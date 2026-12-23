import { useState, useRef, useEffect } from 'react'

import type { Prefs } from './schema'
type Phase = 'morning' | 'afternoon' | 'evening' | 'night'
type Condition = 'Clear' | 'Cloudy' | 'Rain' | 'Storm' | 'Snow'
// Background, raised surface and action color. The same condition drives the art.
const palettes: Record<Condition, Record<Phase, [string, string, string]>> = {
  Clear: {
    morning: ['#fff3e5', '#f9e3d1', '#98431e'],
    afternoon: ['#e7f5fc', '#d4eaf8', '#125b85'],
    evening: ['#321f31', '#482e40', '#ffb994'],
    night: ['#13152e', '#252847', '#b9bbff'],
  },
  Cloudy: {
    morning: ['#f3efea', '#e6dfdb', '#754f44'],
    afternoon: ['#e9eff3', '#d5e0e8', '#38576f'],
    evening: ['#2b2733', '#423c4b', '#efbed5'],
    night: ['#171c2a', '#2a3142', '#bfcdeb'],
  },
  Rain: {
    morning: ['#e4f3ee', '#cde7e1', '#15605d'],
    afternoon: ['#dceff4', '#c4e2eb', '#095974'],
    evening: ['#1e2a3f', '#303d54', '#a8d8ff'],
    night: ['#0d1d30', '#192f48', '#87d4fc'],
  },
  Storm: {
    morning: ['#eeeaf5', '#e0d9ee', '#594578'],
    afternoon: ['#e0e5f5', '#cdd6ee', '#364b8e'],
    evening: ['#282139', '#3e3452', '#e5bcff'],
    night: ['#13172b', '#242c47', '#a8beff'],
  },
  Snow: {
    morning: ['#fff9f7', '#f5eaf1', '#874866'],
    afternoon: ['#f6fbff', '#e3f0fa', '#365883'],
    evening: ['#293045', '#39445e', '#d0dcff'],
    night: ['#182839', '#2b4056', '#bef0ff'],
  },
}
export function Scene({
  phase,
  p,
  children,
}: {
  phase: Phase
  p: Prefs
  children: React.ReactNode
}) {
  const [live, report] = useState<Condition>()
  const enabled = p.weather === 'Live'
  const weather = enabled ? live || 'Clear' : p.weather
  const [background, panel, accent] = (
    Object.hasOwn(palettes, weather)
      ? palettes[weather as Condition]
      : palettes.Clear
  )[phase]
  const day = phase === 'morning' || phase === 'afternoon'
  const season = Math.floor(
    ((new Date().getMonth() + 1 + (p.southern ? 6 : 0)) % 12) / 3,
  )
  useEffect(() => {
    if (
      !enabled ||
      !p.latitude ||
      !p.longitude ||
      !(Math.abs(+p.latitude) <= 90 && Math.abs(+p.longitude) <= 180)
    ) {
      report(undefined)
      return
    }
    const controller = new AbortController()
    async function fetchWeather() {
      try {
        const r = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=' +
            (+p.latitude).toFixed(2) +
            '&longitude=' +
            (+p.longitude).toFixed(2) +
            '&current=weather_code',
          { signal: controller.signal },
        )
        const code = (await r.json()).current.weather_code
        if (!r.ok || !Number.isInteger(code)) throw Error()
        report(
          code >= 95
            ? 'Storm'
            : (code >= 71 && code <= 77) || code >= 85
              ? 'Snow'
              : code >= 51
                ? 'Rain'
                : code >= 2
                  ? 'Cloudy'
                  : 'Clear',
        )
      } catch {
        if (!controller.signal.aborted) report(undefined)
      }
    }
    void fetchWeather()
    const id = setInterval(fetchWeather, 3600000)
    return () => {
      controller.abort()
      clearInterval(id)
    }
  }, [enabled, p.latitude, p.longitude])

  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const observer = new ResizeObserver(() =>
      paint(canvas, phase, weather, season, p.southern),
    )
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [phase, weather, season, p.southern])
  return (
    <div
      className={'weatherHome ' + (day ? 'day' : 'night')}
      style={
        {
          '--bg': background,
          '--panel': panel,
          '--accent': accent,
          '--tint': accent + '1c',
        } as React.CSSProperties
      }
    >
      <canvas className="scenery" ref={ref} aria-hidden="true" />
      {enabled && (
        <small className="forecast">
          {live || 'Weather unavailable'} · Open-Meteo
        </small>
      )}
      {children}
    </div>
  )
}

function paint(
  el: HTMLCanvasElement,
  phase: string,
  weather: string,
  season: number,
  southern: boolean,
) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const w = el.clientWidth,
    h = el.clientHeight
  if (!w || !h) return
  el.width = w * ratio
  el.height = h * ratio
  const c = el.getContext('2d', { willReadFrequently: true })!
  c.scale(ratio, ratio)
  let seed = 7021
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const night = phase === 'night',
    morning = phase === 'morning'
  const mobile = w < 680
  const x = w * (mobile ? 0.809 : 0.731),
    y = h * (mobile ? 0.352 : 0.409),
    r = h * (mobile ? 0.06 : 0.078),
    lake = h * 0.695
  const rect = (
    color: string | CanvasGradient,
    a = 0,
    b = 0,
    width = w,
    height = h,
  ) => {
    c.fillStyle = color
    c.fillRect(a, b, width, height)
  }
  const disc = (a: number, b: number, radius: number, fill: string) => {
    c.beginPath()
    c.arc(a, b, radius, 0, 2 * Math.PI)
    c.fillStyle = fill
    c.fill()
  }
  const glow = (
    a: number,
    b: number,
    rx: number,
    ry: number,
    color: string,
  ) => {
    c.save()
    c.translate(a, b)
    c.scale(rx, ry)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    rect(g, -1, -1, 2, 2)
    c.restore()
  }
  const sky = c.createLinearGradient(0, 0, 0, lake)
  const colors = night
    ? ['#090f26', '#182451', '#49487d', '#a595be']
    : morning
      ? ['#17233f', '#496593', '#d3919f', '#ffc67e']
      : phase === 'afternoon'
        ? ['#111937', '#3c4c89', '#a681b2', '#ffc797']
        : ['#121535', '#453c81', '#bc799f', '#ffc183']
  colors.forEach((color, i) => sky.addColorStop([0, 0.42, 0.8, 1][i], color))
  rect(sky)
  glow(x, lake, w * 0.48, lake, night ? '#8489dcaa' : '#ffae98da')
  for (let i = 0; i < w * 0.21; i++) {
    const a = rand() * w,
      b = rand() * h * 0.53,
      size = rand() ** 6
    c.globalAlpha = 0.2 + rand() * 0.62
    disc(a, b, 0.3 + size, '#fff9eb')
    if (size > 0.875) {
      glow(a, b, 6, 6, '#fff4eb66')
      rect('#fffceb', a - 0.32, b - 3.5, 0.64, 7)
      rect('#fffceb', a - 2.6, b - 0.3, 5.2, 0.6)
    }
  }
  c.globalAlpha = 1
  // Thin, wind-swept clouds over the valley.
  for (let i = 0; i < 35; i++) {
    const a = rand() * w,
      b = (0.25 + rand() * 0.405) * h
    for (let j = 0; j < 18; j++) {
      const u = a + (rand() - 0.5) * w * 0.16
      glow(
        u,
        b + (u - a) * -0.05 + rand() * 9,
        w * (0.01 + rand() * 0.085),
        1 + rand() * 3,
        night ? '#dac1ff0c' : '#ffdde315',
      )
    }
  }
  glow(x, y, r * 4, r * 4, night ? '#d0e6ff5e' : '#fff4d76e')
  glow(x, y, r * 1.55, r * 1.55, '#fffee575')
  if (night) {
    // Fraction of the mean synodic month since the new moon on 6 January 2000.
    let age =
      ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588853) %
      1
    if (southern) age = 1 - age
    disc(x, y, r, '#666884')
    for (let b = -r; b < r; b += 0.5) {
      const radius = Math.sqrt(r * r - b * b),
        terminator = Math.cos(age * 2 * Math.PI) * radius
      rect(
        '#fffbe8',
        x + (age < 0.5 ? terminator : -radius),
        y + b,
        radius - terminator,
        1,
      )
    }
  } else disc(x, y, r, '#fff5d9')
  if (weather && weather !== 'Clear') {
    for (let i = 0; i < 60; i++)
      glow(
        rand() * w,
        (0.16 + rand() * 0.35) * h,
        120,
        27,
        weather === 'Storm' ? '#27283ec9' : '#c4bedccc',
      )
    if (weather === 'Storm') {
      c.strokeStyle = '#fffbff'
      c.lineWidth = 1.7
      c.beginPath()
      c.moveTo(x + r, y)
      c.lineTo(x - r, y + r)
      c.lineTo(x, y + r)
      c.lineTo(x - r, y + 3 * r)
      c.stroke()
    }
  }

  // Layered ridges with progressively coarser silhouettes and individual pines.
  const tree = (a: number, b: number, height: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(a, b - height)
    for (let k = 1; k < 12; k++)
      c.lineTo(
        a - (0.28 + rand() * 0.32) * height * k * 0.014,
        b - height + (k / 11) * height,
      )
    for (let k = 11; k > 0; k--)
      c.lineTo(
        a + (0.28 + rand() * 0.32) * height * k * 0.014,
        b - height + (k / 11) * height,
      )
    c.fill()
    if (height > 30) {
      c.beginPath()
      for (const direction of [-1, 1]) {
        for (let k = 1; k < height * 0.9; k++) {
          const f = k / height
          const width = height * (f * 0.175 + 0.012) * (0.43 + rand() * 0.57)
          const anchor = b - height + k
          c.moveTo(a, anchor - 4)
          c.lineTo(a + direction * width, anchor + height * 0.032)
          c.lineTo(a + direction * width * 0.35, anchor + height * 0.02)
        }
      }
      c.fill()
    }
  }
  const ridge = (
    points: number[],
    color: string,
    rough: number,
    pines: number,
  ) => {
    const n = points.length - 1
    const range = [...points]
    for (let scale = 1; scale < 1024 / n; scale *= 2) {
      for (let i = range.length - 1; i > 0; i--)
        range.splice(
          i,
          0,
          (range[i - 1] + range[i]) / 2 +
            (rough * (rand() - 0.5)) / scale ** 0.77,
        )
    }
    c.fillStyle = color
    c.beginPath()
    c.moveTo(0, h)
    range.forEach((v, i) => c.lineTo((i * w) / (range.length - 1), v * h))
    c.lineTo(w, h)
    c.fill()
    if (pines)
      for (let i = 0; i < range.length; i++) {
        tree(
          (i * w) / (range.length - 1),
          range[i] * h + 2,
          (0.14 + rand() ** 3) * pines * h + 2,
          color,
        )
      }
  }
  ridge(
    [
      0.4, 0.49, 0.38, 0.49, 0.535, 0.48, 0.59, 0.54, 0.61, 0.5, 0.47, 0.39,
      0.5,
    ],
    night ? '#54548a' : '#9a78a1',
    0.1,
    0,
  )
  ridge(
    [
      0.45, 0.48, 0.51, 0.42, 0.54, 0.565, 0.46, 0.582, 0.645, 0.59, 0.54, 0.43,
      0.425,
    ],
    night ? '#363967' : '#685e93',
    0.075,
    0.009,
  )
  ridge(
    [
      0.3, 0.42, 0.45, 0.51, 0.45, 0.565, 0.58, 0.64, 0.68, 0.635, 0.575, 0.54,
      0.4,
    ],
    night ? '#252953' : '#494778',
    0.065,
    0.016,
  )
  ridge(
    [
      0.46, 0.35, 0.41, 0.52, 0.56, 0.59, 0.635, 0.671, 0.701, 0.68, 0.624,
      0.595, 0.48,
    ],
    night ? '#1d2044' : '#30325e',
    0.032,
    0.038,
  )
  // Reflection sampled from the actual skyline and broken into ripples.
  const reflected = document.createElement('canvas')
  reflected.width = el.width
  reflected.height = el.height
  reflected.getContext('2d')!.drawImage(el, 0, 0)
  for (let i = 0; i < h - lake; i++) {
    const src = lake - i * 1.45
    c.drawImage(
      reflected,
      0,
      src * ratio,
      el.width,
      ratio * 1.5,
      rand() * 12 - 6,
      lake + i,
      w,
      1.5,
    )
  }
  const water = c.createLinearGradient(0, lake, 0, h)
  water.addColorStop(0, night ? '#a7a9ed77' : '#ffbdd078')
  water.addColorStop(1, '#262749ca')
  rect(water, 0, lake, w, h - lake)
  for (let i = 0; i < 1600; i++) {
    const a = rand() * w,
      b = lake + rand() * (h - lake)
    rect(
      rand() > 0.48 ? '#17183735' : '#ffe2e129',
      a,
      b,
      rand() * w * 0.048,
      0.4 + rand() * 0.7,
    )
  }
  for (let i = 0; i < 210; i++) {
    const b = rand()
    rect(
      night ? '#fff7ff77' : '#ffecd887',
      x + (rand() - 0.5) * r * 2 * (b + 0.4),
      lake + b * h * 0.3,
      rand() * r * 0.55,
      0.35 + rand(),
    )
  }
  ridge(
    [
      0.42, 0.5, 0.48, 0.555, 0.63, 0.65, 0.72, 0.775, 1.03, 0.93, 0.78, 0.705,
      0.58,
    ],
    '#191c38',
    0.018,
    0.06,
  )
  ridge(
    [
      0.56, 0.5, 0.62, 0.59, 0.68, 0.735, 0.785, 0.865, 1.1, 1.02, 0.88, 0.785,
      0.66,
    ],
    '#101328',
    0.015,
    0.082,
  )
  const edge = mobile ? 0.07 : 0.145
  for (let i = 0; i < 80; i++) {
    const side = rand() > 0.5,
      k = rand()
    tree(
      (side ? 1 - edge * k : edge * k) * w,
      h,
      (0.16 + rand() * 0.64) * (1 - 0.74 * k) * h,
      '#0d1022',
    )
  }
  rect(['#89cfff11', '#52e7af0a', '#ffd27109', '#ff86361b'][season])
  if (['Rain', 'Snow', 'Storm'].includes(weather)) {
    const snow = weather === 'Snow'
    for (let i = 0; i < w * 0.53; i++) {
      const a = rand() * w,
        b = rand() * h
      if (snow) disc(a, b, 0.5 + rand() * 1.8, '#ffffffe0')
      else {
        c.strokeStyle = '#deebff65'
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(a - 3, b + 8 + rand() * 8)
        c.stroke()
      }
    }
    c.save()
    c.translate(w * (mobile ? 0.77 : 0.81), h * 0.78)
    c.scale(mobile ? 0.78 : 1, mobile ? 0.78 : 1)
    c.fillStyle = '#161629'
    c.fillRect(-6, -30, 5, 30)
    c.fillRect(3, -30, 5, 30)
    disc(0, -55, 7, '#efc1a7')
    c.fillStyle = '#efad62'
    c.beginPath()
    c.moveTo(-7, -49)
    c.lineTo(7, -49)
    c.lineTo(12, -19)
    c.lineTo(-12, -19)
    c.fill()
    if (!snow) {
      rect('#161629', 8, -71, 2, 42)
      c.fillStyle = '#e67d7e'
      c.beginPath()
      c.ellipse(9, -64, 30, 16, 0, Math.PI, 2 * Math.PI)
      c.fill()
    } else {
      disc(0, -60, 8, '#a94f5f')
      disc(0, -68, 3, 'white')
      rect('#c46162', -9, -51, 18, 5)
    }
    c.restore()
  }
  const shade = c.createLinearGradient(0, 0, w, 0)
  shade.addColorStop(0, '#0d1023db')
  shade.addColorStop(0.28, '#1213289a')
  shade.addColorStop(0.66, '#15143000')
  rect(shade)
  const fade = c.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, '#0c0e20a3')
  fade.addColorStop(0.32, '#12141400')
  // The CSS mask blends the shoreline into the active home background.
  rect(fade)
  const data = c.getImageData(0, 0, el.width, el.height)
  for (let i = 0; i < data.data.length; i += 4) {
    const grain =
      (rand() - 0.5) *
      7 *
      Math.min(1, ((data.data.length - i) / data.data.length) * 7)
    for (let j = 0; j < 3; j++) data.data[i + j] += grain
  }
  c.putImageData(data, 0, 0)
}

export function Orb({
  mode = 'idle',
}: {
  mode?: 'idle' | 'listening' | 'thinking' | 'speaking'
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    let frame = 0
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let last = 0,
      phase = 0
    function draw(ms: number) {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (ms - last < 32 && last) return
      phase +=
        Math.min(50, ms - last) *
        { idle: 0.0007, listening: 0.002, thinking: 0.005, speaking: 0.003 }[
          mode
        ]
      last = ms
      const t = phase
      ctx.clearRect(0, 0, 240, 240)
      ctx.save()
      ctx.translate(120, 120)
      const fill = ctx.createRadialGradient(-16, -25, 0, 0, 0, 100)
      ;['#d9fff3', '#8eeac7', '#22aa93', '#096454', '#71d8bc55'].forEach(
        (color, i) => fill.addColorStop(i / 4, color),
      )
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(0, 0, 99, 0, 2 * Math.PI)
      ctx.fill()
      ctx.globalCompositeOperation = 'screen'
      for (let j = 0; j < 54; j++) {
        const k = (j / 54) * Math.PI * 2
        ctx.beginPath()
        for (let i = 0; i <= 120; i++) {
          const a = (i * Math.PI) / 60
          const r =
            78 +
            15 * Math.cos(a * 3 + k + t) +
            8 * Math.sin(a * 2 - k - t * 0.8) +
            (mode === 'speaking' ? 10 * Math.sin(7 * a + t * 5) : 0)
          ctx.lineTo(r * Math.cos(a), r * Math.sin(a) + 16 * Math.sin(k + t))
        }
        ctx.strokeStyle =
          j < 18 ? '#b5fff597' : j < 36 ? '#79eecd9a' : '#ebfff299'
        ctx.lineWidth = 1.25
        ctx.stroke()
      }
      ctx.restore()
    }
    draw(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [mode])
  return (
    <canvas
      className={'orb ' + mode}
      width="240"
      height="240"
      ref={ref}
      aria-label={'Coach ' + mode}
    />
  )
}
