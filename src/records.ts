import { dayKey, localDay, shift, uid, type Data } from './model.ts'
import { kinds, type Kind, type RecordItem } from './schema.ts'
export function entry(
  kind: Kind,
  text: string,
  day: string,
  tag = '',
  value = 0,
): RecordItem {
  return {
    id: uid(),
    kind,
    text,
    day,
    tag,
    value,
    at: Date.now(),
    approved: false,
    confidence: 'Statement',
    temporary:
      [
        'Water',
        'Meal',
        'Shopping',
        'Mood',
        'Sleep',
        'Screen',
        'Expense',
        'Delay',
      ].includes(kind) || /\btoday|temporary|this week|tomorrow\b/i.test(text),
  }
}
export function categorize(text: string, today: string) {
  const match = (pattern: RegExp) => text.match(pattern)?.[1]?.trim()
  const amount = match(
    /(?:spent|paid|expense|cost|[$€£])\s*[$€£]?\s*(\d+(?:\.\d+)?)/i,
  )
  const value = Number(match(/(\d+(?:\.\d+)?)/) || 0)
  const item = match(
    /^(?:please )?(?:buy|get me|add(?! (?:task|event|reminder))|shopping)\s+(.+?)(?: to (?:my |the )?(?:shopping |grocery )?list)?$/i,
  )
  if (amount)
    return entry(
      'Expense',
      text,
      today,
      /food|lunch|coffee|grocer|dinner/i.test(text)
        ? 'Food'
        : /bus|train|taxi|fuel/i.test(text)
          ? 'Travel'
          : 'Other',
      Number(amount),
    )
  if (
    /\bwater\b/i.test(text) &&
    !item &&
    (/\b(dr[aoi]nk|had|log|add|glass(?:es)?)\b/i.test(text) ||
      value ||
      text.trim().toLowerCase() === 'water')
  )
    return entry(
      'Water',
      text,
      today,
      'ml',
      (value || 1) *
        (/\bml\b|\dml/i.test(text)
          ? 1
          : /lit(er|re)|\dl\b/i.test(text)
            ? 1000
            : 250),
    )
  if (item)
    return entry(
      'Shopping',
      item,
      today,
      /milk|eggs?|bread|fruit|cheese|banana|apple|rice/i.test(item)
        ? 'Groceries'
        : 'General',
    )
  if (/^(?:i )?(?:ate|had .*for |meal|breakfast|dinner|lunch)/i.test(text))
    return entry('Meal', text, today)
  if (/sleep|slept/i.test(text) && value)
    return entry('Sleep', text, today, 'hours', value)
  if (/mood/i.test(text) && value)
    return entry('Mood', text, today, 'out of 10', Math.min(10, value))
  if (/^(?:remember |my |i (?:live|prefer|am) )/i.test(text))
    return entry('Fact', text.replace(/^remember (?:that )?/i, ''), today)
  return entry('Thought', text, today)
}
function claim(text: string) {
  const clean = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
  const m =
    clean.match(/^(.+?)\s*(?:\s+is\s+|:\s*|=\s*)(.+)$/) ||
    clean.match(/^(i (?:live in|prefer|am|work at|like|love|hate)) (.+)$/)
  return m && [m[1].trim(), m[2].trim()]
}
export function conflict(entries: RecordItem[], e: RecordItem) {
  const next = claim(e.text)
  return next && e.kind === 'Fact'
    ? entries.find((other) => {
        const old = claim(other.text)
        return (
          !other.archived &&
          other.id !== e.id &&
          other.kind === 'Fact' &&
          old &&
          old[0] === next[0] &&
          old[1] !== next[1]
        )
      })
    : undefined
}
export function storeEntry(s: Data, e: RecordItem, replace?: string) {
  return [
    e,
    ...s.entries
      .filter((x) => x.id !== e.id)
      .map((x) =>
        x.id === replace ? { ...x, archived: true, approved: false } : x,
      ),
  ]
}
export type Result = {
  id: string
  day: string
  kind: string
  text: string
  tag?: string
  at?: number
  ties?: string[]
}
export function index(s: Data): Result[] {
  const result: Result[] = [
    ...s.entries.filter((x) => !x.archived),
    ...s.notes.map((n) => ({ ...n, kind: 'Note' })),
    ...s.tasks
      .filter((t) => !t.sample)
      .map((t) => ({
        id: t.id,
        day: t.day,
        kind: 'Task',
        tag: t.category,
        ties: [t.after, t.goal, t.movedFrom].filter((id): id is string => !!id),
        text: [
          t.title,
          t.time,
          t.done ? 'completed' : 'open',
          ...(t.steps?.map((x) => x.label) ?? []),
        ].join(' '),
      })),
    ...Object.entries(s.reviews).map(([day, r]) => ({
      id: 'review' + day,
      day,
      kind: 'Review',
      text: [r.win, r.obstacle, r.change].filter(Boolean).join(' · '),
    })),
    ...s.sessions.map((x) => ({
      id: x.id,
      day: x.day,
      kind: 'Focus',
      ties: [x.task],
      text: x.title + ' ' + x.minutes + ' min',
      at: x.start,
    })),
    ...[{ messages: s.messages, title: s.thread }, ...s.threads].flatMap(
      (thread, j) =>
        thread.messages.map((m, i) => ({
          id: 'chat' + j + '-' + i,
          day: m.date || '',
          kind: 'Chat',
          tag: thread.title,
          text: m.content,
        })),
    ),
  ]
  if (s.prefs.biography)
    result.push({
      id: 'bio',
      day: '',
      kind: 'Biography',
      text: s.prefs.biography,
    })
  return result.sort(
    (a, b) => b.day.localeCompare(a.day) || (b.at || 0) - (a.at || 0),
  )
}
export function search(items: Result[], query: string, today: string) {
  const q = query.toLowerCase().trim()
  const day = q.includes('yesterday')
    ? shift(today, -1)
    : q.includes('tomorrow')
      ? shift(today, 1)
      : q.includes('today')
        ? today
        : ''
  const older = q.includes('last week') ? 7 : q.includes('last month') ? 30 : 0
  const words = q
    .replace(
      /last (week|month)|today|tomorrow|yesterday|\b(show|me|my|what|did|was|were|all|find|when|from|the|i|on|about|for|in|of|have|do|how|much)\b/g,
      ' ',
    )
    .replace(/spent|spending|expenses/g, 'expense')
    .replace(/\b(ate|eat|eaten)\b/g, 'meal')
    .replace(/\bslept\b/g, 'sleep')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  return items.filter(
    (i) =>
      (!day || i.day === day) &&
      (!older || (i.day >= shift(today, -older) && i.day <= today)) &&
      words.every((w) =>
        [i.text, i.kind, i.tag, i.day]
          .join(' ')
          .toLowerCase()
          .includes(w.replace(/s$/, '')),
      ),
  )
}
export function linked(a: Result, b: Result) {
  if (a.id === b.id) return false
  if (a.ties?.includes(b.id) || b.ties?.includes(a.id)) return true
  const key = (i: Result) =>
    (i.tag + ' ' + i.text)
      .toLowerCase()
      .match(/[\p{L}\p{N}]{3,}/gu)
      ?.filter(
        (w) =>
          ![
            'undefined',
            'and',
            'for',
            'the',
            'with',
            'day',
            'open',
            'completed',
            'min',
            'from',
            'this',
            'you',
            'that',
            'was',
            'have',
          ].includes(w),
      ) ?? []
  const values = new Set(key(a))
  return key(b).some((v) => values.has(v)) || (!!a.day && a.day === b.day)
}
export function grouped(list: Result[]) {
  const map = new Map<string, Result[]>()
  for (const item of list) {
    const key = (item.day || 'Undated') + ' · ' + (item.tag || item.kind)
    map.set(key, [...(map.get(key) ?? []), item])
  }
  return [...map]
}
export function upcoming(s: Data, today: string) {
  return s.entries.flatMap((e) => {
    if (e.archived || e.done) return []
    let date = e.day
    if (e.kind === 'Birthday') {
      date = today.slice(0, 4) + e.day.slice(4)
      if (date < today) date = String(+today.slice(0, 4) + 1) + e.day.slice(4)
    } else if (e.kind === 'Person') {
      date = e.until || shift(e.day, 14)
    } else if (e.kind !== 'Event') return []
    if (date > shift(today, 7) || (date < today && e.kind !== 'Person'))
      return []
    return [
      {
        id: e.id,
        text:
          (e.kind === 'Person'
            ? 'Check in with '
            : e.kind === 'Birthday'
              ? 'Plan a birthday for '
              : 'Prepare for ') +
          e.text +
          ' · ' +
          date,
      },
    ]
  })
}
export const numeric: Partial<Record<Kind, string>> = {
  Expense: 'Amount',
  Water: 'Milliliters',
  Sleep: 'Hours',
  Mood: 'Mood out of 10',
  Screen: 'Minutes',
}
export const dated = kinds.filter((k) =>
  ['Event', 'Birthday', 'Person', 'Goal', 'Experiment'].includes(k),
)
export function period(today: string, unit: string, n: number) {
  const d = localDay(today)
  if (unit === 'Day') d.setDate(d.getDate() + n)
  if (unit === 'Week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n * 7)
  if (unit === 'Month') {
    d.setDate(1)
    d.setMonth(d.getMonth() + n)
  }
  if (unit === 'Year') {
    d.setMonth(0, 1)
    d.setFullYear(d.getFullYear() + n)
  }
  const start = dayKey(d)
  if (unit === 'Year') d.setFullYear(d.getFullYear() + 1)
  else if (unit === 'Month') d.setMonth(d.getMonth() + 1)
  else d.setDate(d.getDate() + (unit === 'Week' ? 7 : 1))
  return [start, dayKey(d)]
}
