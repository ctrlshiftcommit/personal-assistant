import { complete } from './transport.ts'
import { system } from './prompt.ts'
export { system, context } from './prompt.ts'
import { type Data, type Task, dayKey } from './model.ts'
import { modes, themes, type Usage, type Prefs } from './schema.ts'
import { categorize, storeEntry, conflict, entry } from './records.ts'
import { makeTask, violation } from './planning.ts'
export const services = {
  Groq: [
    'https://api.groq.com/openai/v1/chat/completions',
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
  ],
  OpenRouter: [
    'https://openrouter.ai/api/v1/chat/completions',
    'openai/gpt-4o',
    'openai/gpt-4o-mini',
  ],
  Gemini: [
    'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    'gemini-2.5-pro',
    'gemini-2.5-flash',
  ],
  Ollama: [
    'http://127.0.0.1:11434/v1/chat/completions',
    'llama3.2',
    'llama3.2:1b',
  ],
  Custom: ['', '', ''],
}
export function route(p: Prefs, summary = false) {
  const [url, model, small] =
    services[p.provider as keyof typeof services] || services.Custom
  return {
    url: ['Custom', 'Ollama'].includes(p.provider) ? p.endpoint || url : url,
    model: summary ? p.small || small || p.model : p.model || model,
  }
}
export function enabled(s: Data, key: string) {
  return !!(key && route(s.prefs).model && route(s.prefs).url)
}
function failure(code: number, provider: string) {
  if (code === -1)
    return 'Could not unlock the saved key. Reconnect in Models & usage.'
  if (code === 401 || code === 403)
    return (
      provider +
      ' rejected this key or denied model access. Check your key and permissions.'
    )
  if (code === 429)
    return 'Rate limited by ' + provider + '. Check your quota or retry later.'
  if (code === 408)
    return 'The request timed out. Check your connection and retry.'
  if (code === 404 || code === 400 || code === 422)
    return (
      'Check the endpoint and model ID. ' +
      provider +
      ' returned HTTP ' +
      code +
      '.'
    )
  if (code >= 200 && code < 300)
    return provider + ' returned no usable message. Try another model.'
  return (
    'Could not reach ' +
    provider +
    (code ? ' (HTTP ' + code + ')' : '') +
    '. Check your connection and endpoint.'
  )
}
export async function request(
  s: Data,
  key: string,
  text: string,
  signal: AbortSignal,
  task?: Task,
  privateMode = false,
  summary = false,
  history: { role: string; content: string }[] = [],
  test = false,
) {
  const p = s.prefs
  const { url, model } = route(p, summary)
  const usage: Usage = {
    day: dayKey(new Date()),
    model,
    provider: p.provider,
    input: 0,
    output: 0,
    status: 0,
    cost: 0,
  }
  try {
    if (!model) throw Error()
    const response = await complete(
      p.provider,
      url,
      key,
      {
        model,
        max_tokens: test ? 350 : 1400,
        messages: [
          {
            role: 'system',
            content: test
              ? 'You are a connection check. Reply in one short sentence.'
              : system(s, task, privateMode),
          },
          ...history.slice(-10).map(({ role, content }) => ({ role, content })),
          { role: 'user', content: text },
        ],
      },
      signal,
    )
    usage.status = response.status
    if (response.status < 200 || response.status >= 300) throw Error()
    const data = JSON.parse(response.body)
    usage.input = Number(data.usage?.prompt_tokens || 0)
    usage.output = Number(data.usage?.completion_tokens || 0)
    usage.cost =
      (usage.input * p.inputPrice + usage.output * p.outputPrice) / 1000000
    const answer = data.choices?.[0]?.message?.content
    if (typeof answer !== 'string' || !answer.trim()) throw Error()
    return { answer, usage, failed: false }
  } catch {
    return {
      answer: failure(signal.aborted ? 408 : usage.status, p.provider),
      usage,
      failed: true,
    }
  }
}
const configurable = [
  'theme',
  'font',
  'size',
  'spacing',
  'weight',
  'density',
  'weather',
  'sky',
  'mode',
  'challenge',
  'speed',
  'orb',
  'peak',
  'capacity',
  'water',
  'mealtime',
  'currency',
  'instructions',
  'rules',
  'biography',
  'accent',
  'background',
  'voice',
  'southern',
  'predict',
] as const
export const options: Record<string, readonly string[]> = {
  theme: themes,
  mode: modes,
  font: ['Sans', 'Serif', 'System', 'Mono'],
  weather: ['Clear', 'Cloudy', 'Rain', 'Storm', 'Snow', 'Live'],
  sky: ['Match app', 'Weather'],
}
export function modelSetting(s: Data, answer: string, today: string) {
  const task = answer
    .trim()
    .match(
      /^LUMA_TASK (\d{4}-\d{2}-\d{2}) ((?:[01]\d|2[0-3]):[0-5]\d) (\d{1,3}) ([^\n]{1,120})$/,
    )
  if (task) {
    const [, day, time, duration, title] = task
    if (
      day < today ||
      dayKey(new Date(day + 'T12:00:00')) !== day ||
      +duration < 1 ||
      +duration > 720
    )
      return
    const item = { ...makeTask(title, day, time), minutes: +duration }
    if (violation(item, s)) return
    return {
      change: { tasks: [...s.tasks, item] },
      reply:
        'Add “' +
        title +
        '” on ' +
        day +
        ' at ' +
        time +
        ' for ' +
        duration +
        ' min?',
      confirm: true,
    }
  }
  const memory = answer.trim().match(/^LUMA_REMEMBER ([^\n]{1,500})$/)
  if (memory) {
    const fact = entry('Fact', memory[1], today)
    const previous = conflict(s.entries, fact)
    return {
      change: { entries: storeEntry(s, fact, previous?.id) },
      reply: previous
        ? 'Replace “' + previous.text + '” with “' + fact.text + '”?'
        : 'Remember “' + fact.text + '” on this device?',
      confirm: true,
    }
  }
  const instruction = answer
    .trim()
    .match(
      /^LUMA_SET (theme|size|font|density|mode|speed|empathy|humor|firmness|detail|directness|proactive|adaptive|challenge|peak|capacity|water) ([^\n]{1,60})$/i,
    )
  if (!instruction) return
  const proposal = command(
    s,
    'Set ' + instruction[1] + ' to ' + instruction[2],
    today,
  )
  return proposal?.confirm ? proposal : undefined
}
export function command(
  s: Data,
  text: string,
  today: string,
): { change: Partial<Data>; reply: string; confirm?: boolean } | undefined {
  const say = (change: Partial<Data>, reply: string, confirm = false) => ({
    change,
    reply,
    confirm,
  })
  const task = text.match(
    /^(?:add|create|schedule) (?:a )?task[: ]+(.+?)(?: at (\d\d?:\d\d))?$/i,
  )
  if (task) {
    const t = makeTask(task[1], today, task[2]?.padStart(5, '0'))
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))
      return say({}, 'Use a time like 14:30.')
    const issue = violation(t, s)
    return issue
      ? say({}, issue)
      : say(
          { tasks: [...s.tasks, t] },
          'Add “' + t.title + '” today at ' + t.time + '?',
          true,
        )
  }
  const natural = text.match(/^(?:never schedule|no |do not schedule)/i)
  if (natural && /\b(before|after)\b/i.test(text))
    return say(
      {
        prefs: {
          ...s.prefs,
          rules: [s.prefs.rules, text].filter(Boolean).join('\n'),
        },
      },
      'Save this personal rule? ' + text,
      true,
    )
  const setting = text
    .replace(/\bhome theme\b/i, 'sky')
    .replace(/\btheme (?:to )?weather$/i, 'sky to Weather')
    .replace(/\bfont size\b/i, 'size')
    .replace(/\bauto focus\b/i, 'autofocus')
    .replace(/\bcoaching mode\b/i, 'mode')
    .replace(/\bwater interval\b/i, 'water')
    .replace(/\bmeal time\b/i, 'mealtime')
    .match(/^(?:set|change|switch) (?:my |your |the )?([\w ]+?) (?:to )?(.+)$/i)
  const toggle = text.match(/^(?:turn |switch )?(on|off|enable|disable) (.+)$/i)
  if (setting || toggle) {
    const field = (toggle?.[2] ?? setting![1]).toLowerCase().replaceAll(' ', '')
    const value = toggle?.[1] ?? setting![2]
    const key = configurable.find((x) => x === field)
    const slider = (
      Object.keys(s.personality) as (keyof Data['personality'])[]
    ).find((k) => k.toLowerCase() === field)
    const booleanSetting =
      ['proactive', 'adaptive', 'autofocus'].includes(field) ||
      (key && typeof s.prefs[key] === 'boolean')
    if (
      booleanSetting &&
      !/^(on|true|enable|yes|off|false|disable|no)$/i.test(value)
    )
      return say({}, 'Choose on or off.')
    const bool = /^(on|true|enable|yes)$/i.test(value)
    const reply =
      'Change ' +
      (field === 'sky' ? 'home theme' : field) +
      ' to ' +
      value +
      '?'
    if (slider && +value >= 0 && +value <= 100)
      return say(
        { personality: { ...s.personality, [slider]: +value } },
        reply,
        true,
      )
    if (['proactive', 'adaptive', 'autofocus'].includes(field))
      return say(
        { [field === 'autofocus' ? 'autoFocus' : field]: bool },
        reply,
        true,
      )
    if (key) {
      if (key === 'weather' && value.toLowerCase() === 'live')
        return say(
          {},
          'Set your coordinates and enable live weather in Appearance.',
        )
      if (key === 'mealtime' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
        return say({}, 'Use a time like 14:30.')
      const bounds: Record<string, number[]> = {
        speed: [0.5, 2],
        size: [80, 135],
        spacing: [-1, 3],
        weight: [300, 800],
        density: [75, 130],
        peak: [0, 23],
        capacity: [60, 1440],
        water: [0, 1440],
        orb: [0, 360],
      }
      const v = options[key]
        ? options[key].find((x) => x.toLowerCase() === value.toLowerCase())
        : typeof s.prefs[key] === 'boolean'
          ? bool
          : typeof s.prefs[key] === 'number'
            ? Number(value)
            : value
      if (
        v === undefined ||
        (typeof v === 'number' &&
          (!Number.isFinite(v) || v < bounds[key][0] || v > bounds[key][1])) ||
        (['accent', 'background'].includes(key) &&
          !/^#[0-9a-f]{6}$/i.test(value))
      )
        return say({}, 'Check the allowed values in Settings.')
      return say({ prefs: { ...s.prefs, [key]: v } }, reply, true)
    }
  }
  if (/^(?:bought|got|check off|remove) /i.test(text)) {
    const item = text
      .replace(/^(?:bought|got|check off|remove) /i, '')
      .toLowerCase()
    const found = s.entries.find(
      (e) => e.kind === 'Shopping' && e.text.toLowerCase() === item && !e.done,
    )
    if (found)
      return say(
        { entries: storeEntry(s, { ...found, done: true }) },
        'Checked off ' + found.text + '.',
      )
  }
  if (/shopping list/i.test(text) && !/^add/i.test(text))
    return say(
      {},
      s.entries
        .filter((e) => e.kind === 'Shopping' && !e.done)
        .map((e) => e.text)
        .join(', ') || 'Your list is empty.',
    )
  if (
    /^(?:how much|what did|show me|total)/i.test(text) &&
    /spend|spent|expense/i.test(text)
  ) {
    const month = /month/i.test(text)
    const expenses = s.entries.filter(
      (e) =>
        e.kind === 'Expense' &&
        (month ? e.day.startsWith(today.slice(0, 7)) : e.day === today),
    )
    return say(
      {},
      'You logged ' +
        s.prefs.currency +
        ' ' +
        expenses.reduce((v, e) => v + e.value, 0).toFixed(2) +
        (month ? ' this month.' : ' today.'),
    )
  }
  if (/^remember (?:that )?/i.test(text) && /birthday/i.test(text)) {
    const date = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
    if (date)
      return say(
        {
          entries: [
            entry(
              'Birthday',
              text
                .replace(/^remember (?:that )?/i, '')
                .split(/['’]s birthday| birthday/i)[0],
              date,
            ),
            ...s.entries,
          ],
        },
        'Save this birthday on ' + date + '?',
        true,
      )
  }
  if (/^i (?:talked|spoke|met|caught up) (?:to |with )?/i.test(text)) {
    const person = text
      .replace(/^i (?:talked|spoke|met|caught up) (?:to |with )?/i, '')
      .split(/ about | today| yesterday/i)[0]
    return say(
      { entries: [entry('Person', text, today, person), ...s.entries] },
      'Remember this and suggest following up with ' +
        person +
        ' in two weeks?',
      true,
    )
  }
  if (
    /^(?:i am|i['’]m|i feel) (?:so |very |really )?(?:tired|burnt out|exhausted|overwhelmed|frustrated|stuck|anxious)\b/i.test(
      text,
    )
  )
    return
  const e = categorize(text, today)
  if (e.kind !== 'Thought' && !text.includes('?')) {
    if (e.kind === 'Shopping') {
      const items = e.text
        .split(/, | and /)
        .map((item) => categorize('buy ' + item, today))
      return say(
        { entries: [...items, ...s.entries] },
        'Added ' + items.map((x) => x.text).join(', ') + ' to Shopping.',
      )
    }
    const previous = conflict(s.entries, e)
    const implicit = e.kind === 'Fact' && !/^remember /i.test(text)
    return say(
      { entries: storeEntry(s, e, previous?.id) },
      previous
        ? 'Replace “' + previous.text + '” with “' + e.text + '”?'
        : implicit
          ? 'Save this as a memory?'
          : 'Saved to ' + e.kind + '.',
      !!previous || implicit,
    )
  }
  if (/^capture /i.test(text))
    return say(
      { entries: [entry('Thought', text.slice(8), today), ...s.entries] },
      'Thought saved.',
    )
}
