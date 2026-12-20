import { useEffect, useState } from 'react'
import { native } from './native'
import type { Shared, Phone } from './schema'
const toggles = [
  ['ongoing', 'Persistent focus notification'],
  ['track', 'Classify screen time'],
  ['overlay', 'Remind me after the time limit'],
  ['intent', 'Ask my intent when opening apps'],
  ['adaptive', 'Increase intervals after dismissals'],
  ['notifications', 'Summarize incoming notifications'],
  ['charging', 'Evening charging routine'],
  ['bluetooth', 'Paired device routine'],
  ['location', 'Arrival reminders'],
  ['hardware', 'Volume shortcut in Luma'],
] as const
export function PhoneTools({ s, patch, today }: Shared) {
  const [device, update] = useState<{
    locked?: boolean
    list?: string[]
    summary?: string
    screen?: { name: string; minutes: number; group: string }[]
    running?: boolean
    access?: string
    apps?: string[]
  }>({})
  const p = s.phone
  const set = (v: Partial<Phone>) => patch({ phone: { ...p, ...v } })
  const refresh = () => update(JSON.parse(native('status') || '{}'))
  useEffect(() => {
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  if (!window.Luma)
    return (
      <p>
        Install the Android build for device permissions, biometric lock, screen
        time, overlays, widgets, tiles and hardware shortcuts.
      </p>
    )
  return (
    <div className="fields">
      <button className="secondary" onClick={() => native('lock')}>
        {device.locked ? 'Disable' : 'Enable'} app lock
      </button>
      <small>
        Use Android biometrics or device credentials. The lock hides task
        details on external surfaces.
      </small>
      {toggles.map(([k, label]) => (
        <label key={k} className="switch">
          <input
            type="checkbox"
            checked={p[k]}
            onChange={() => set({ [k]: !p[k] })}
          />
          {label}
        </label>
      ))}
      <details open>
        <summary>Apps and agreements</summary>
        <small>
          One line per app. Use package | productive, neutral or distracting |
          optional prerequisite task title. Overlays are always dismissible.
        </small>
        <textarea
          rows={4}
          value={p.apps}
          placeholder="com.instagram.android | distracting | Study"
          onChange={(e) => set({ apps: e.target.value })}
        />
        <select
          value=""
          onChange={(e) =>
            set({
              apps: [p.apps, e.target.value + ' | distracting']
                .filter(Boolean)
                .join('\n'),
            })
          }
        >
          <option value="">Add installed app…</option>
          {device.apps?.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <label>
          Limit in minutes
          <input
            type="number"
            min="1"
            value={p.limit}
            onChange={(e) => set({ limit: Math.max(1, +e.target.value) })}
          />
        </label>
      </details>
      {p.bluetooth && (
        <label>
          Connected device
          <select
            value={p.device}
            onChange={(e) => set({ device: e.target.value })}
          >
            <option value="">Select paired device</option>
            {device.list?.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      )}
      {p.location && (
        <>
          <small>
            While the monitor runs, check for arrival near this point. Location
            stays on your phone.
          </small>
          <label>
            Place
            <input
              value={p.place}
              onChange={(e) => set({ place: e.target.value })}
            />
          </label>
          <div className="pair">
            {(['latitude', 'longitude'] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  value={p[k]}
                  onChange={(e) => set({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Radius in meters
            <input
              type="number"
              min={50}
              value={p.radius}
              onChange={(e) => set({ radius: Math.max(50, +e.target.value) })}
            />
          </label>
        </>
      )}
      <small>
        Grant only the access you want. Start or restart the monitor after
        changing device options. Ongoing monitoring shows a service
        notification.
      </small>
      <div className="chips">
        {[
          'Permissions',
          'Usage access',
          'Overlay access',
          'Notification access',
        ].map((x) => (
          <button key={x} onClick={() => native(x)}>
            {x}
          </button>
        ))}
      </div>
      <small>{device.access}</small>
      <button
        className="primary"
        onClick={() => {
          native(device.running ? 'stop' : 'start')
          setTimeout(refresh, 900)
        }}
      >
        {device.running ? 'Stop' : 'Start'} monitor
      </button>
      <button className="link" onClick={refresh}>
        Refresh device data
      </button>
      <p>{device.summary}</p>
      {device.screen?.map((row) => (
        <small key={row.name}>
          {row.name} · {row.group} · {row.minutes} min
        </small>
      ))}
      {device.screen?.length ? (
        <button
          className="secondary"
          onClick={() => {
            const minutes = device.screen!.reduce((n, r) => n + r.minutes, 0)
            patch({
              entries: [
                {
                  id: 'screen' + today,
                  day: today,
                  at: Date.now(),
                  kind: 'Screen',
                  text: 'Android screen time',
                  tag: 'minutes',
                  value: minutes,
                  confidence: 'Confirmed',
                  temporary: true,
                  approved: false,
                },
                ...s.entries.filter((e) => e.id !== 'screen' + today),
              ],
            })
          }}
        >
          Save today’s screen time to Insights
        </button>
      ) : null}
      <small>
        Long-press the launcher to add Luma’s widget. Edit Android Quick
        Settings to add Focus, Capture, Pause or Voice. When enabled, press
        volume down twice in Luma to open voice chat.
      </small>
    </div>
  )
}
