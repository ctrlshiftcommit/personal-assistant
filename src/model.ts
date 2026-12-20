import { extras, type Extras, type Message } from './schema.ts'
export const categories = [
  'Work',
  'Health',
  'Study',
  'Personal',
  'Mindfulness',
] as const
export type Task = {
  id: string
  title: string
  day: string
  time: string
  minutes: number
  category: (typeof categories)[number]
  done: boolean
  sample?: boolean
  movedFrom?: string
  after?: string
  important?: boolean
  urgent?: boolean
  demanding?: boolean
  goal?: string
  steps?: { label: string; done: boolean }[]
  completedAt?: number
}
export type Review = { win: string; obstacle: string; change: string }
export const styles = ['Quick start', 'Full session', 'Short sprint'] as const
export type Style = (typeof styles)[number]
export type Focus = {
  taskId: string
  end: number
  start: number
  style: Style
  checked: boolean
}
export const sections = ['Coach', 'Plan', 'Daily review'] as const
export type Section = (typeof sections)[number]
export const personality = {
  Firmness: 45,
  Empathy: 75,
  Humor: 15,
  Directness: 55,
  Detail: 45,
}
export type Data = Extras & {
  name: string
  named: boolean
  user: string
  tasks: Task[]
  personality: typeof personality
  layout: Section[]
  hidden: Section[]
  proactive: boolean
  adaptive: boolean
  autoFocus: boolean
  reviews: Record<string, Review>
  focus?: Focus
  snooze: Record<string, number>
  messages: Message[]
  notes: { id: string; text: string; day: string }[]
  outcomes: { id: string; style: Style; success: boolean }[]
}
const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
export const localDay = (day: string) => new Date(day + 'T12:00:00')
export function shift(day: string, amount: number) {
  const d = localDay(day)
  d.setDate(d.getDate() + amount)
  return dayKey(d)
}
export const clock = (minutes: number) =>
  pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
export const timeLabel = (t: string) =>
  [
    (Number(t.slice(0, 2)) % 12 || 12) + t.slice(2),
    Number(t.slice(0, 2)) < 12 ? 'AM' : 'PM',
  ].join(' ')
export const startOf = (t: Task) => new Date(t.day + 'T' + t.time).getTime()
export const forDay = (s: Data, day: string) =>
  s.tasks
    .filter((t) => t.day === day)
    .sort((a, b) => a.time.localeCompare(b.time))
export const uid = () =>
  crypto.randomUUID?.() ??
  Date.now().toString(36) + Math.random().toString(36).slice(2)
export function createData(now: Date): Data {
  const day = dayKey(now)
  const base = Math.max(
    0,
    Math.min(
      20 * 60,
      Math.floor((now.getHours() * 60 + now.getMinutes()) / 30) * 30 - 60,
    ),
  )
  const sample: [string, Task['category'], number, number][] = [
    ['Morning walk', 'Health', 0, 30],
    ['Deep work session', 'Work', 60, 60],
    ['Read 20 pages', 'Study', 150, 30],
    ['Evening wind down', 'Mindfulness', 225, 15],
  ]
  if (base >= 660) sample[0][0] = 'Walk outside'
  return {
    ...extras(),
    name: 'Luma',
    named: false,
    user: '',
    personality: { ...personality },
    proactive: true,
    adaptive: true,
    autoFocus: false,
    layout: ['Plan', 'Coach', 'Daily review'],
    hidden: [],
    reviews: {},
    snooze: {},
    notes: [],
    outcomes: [],
    messages: [],
    tasks: sample.map(([title, category, delay, minutes], i) => ({
      id: uid(),
      title,
      category,
      time: clock(base + delay),
      day,
      minutes,
      done: i === 0,
      sample: true,
    })),
  }
}

export function recommend(s: Data): Style {
  if (!s.adaptive || !s.outcomes.length) return 'Full session'
  // A neutral prior keeps a technique with little evidence in rotation.
  const score = (style: Style) => {
    const history = s.outcomes.filter((o) => o.style === style)
    return (1 + history.filter((o) => o.success).length) / (2 + history.length)
  }
  return [...styles].sort((a, b) => score(b) - score(a))[0]
}
export const lengthOf = (t: Task, style: Style) =>
  Math.min(
    t.minutes,
    style === 'Quick start' ? 5 : style === 'Short sprint' ? 15 : t.minutes,
  )
export const blocked = (t: Task, tasks: Task[]) =>
  !!t.after && tasks.some((x) => x.id === t.after && !x.done)
export function priority(tasks: Task[], now: number) {
  const open = tasks.filter((t) => !t.done)
  const pending = open.some((t) => !t.sample)
    ? open.filter((t) => !t.sample)
    : open
  return (
    pending.find(
      (t) => startOf(t) <= now && startOf(t) + t.minutes * 60000 > now,
    ) ?? pending[0]
  )
}
export function dueTask(s: Data, now: Date) {
  if (!s.autoFocus || s.focus) return
  return forDay(s, dayKey(now)).find(
    (t) =>
      !t.done &&
      !blocked(t, s.tasks) &&
      !t.sample &&
      startOf(t) <= +now &&
      startOf(t) + t.minutes * 60000 > +now &&
      !(s.snooze['auto' + t.id] > +now),
  )
}
export function promptFor(s: Data, now: Date) {
  if (!s.proactive) return
  const tasks = forDay(s, dayKey(now))
  const task = priority(
    tasks.filter((t) => !blocked(t, s.tasks)),
    +now,
  )
  if (
    task &&
    !task.sample &&
    startOf(task) <= +now &&
    !(s.snooze[task.id] > +now)
  ) {
    const late = +now >= startOf(task) + task.minutes * 60000
    return {
      task,
      key: task.id,
      label: late ? 'Running behind' : 'Time to start',
    }
  }
  if (
    now.getHours() >= 19 &&
    !s.reviews[dayKey(now)] &&
    !s.snooze['review' + dayKey(now)] &&
    tasks.some((t) => !t.sample)
  )
    return {
      task: undefined,
      key: 'review' + dayKey(now),
      label: 'Evening check-in',
    }
}
export function advice(s: Data, t?: Task, behind = false) {
  const p = s.personality
  if (!t)
    return p.Empathy > 55
      ? 'You have some space today. What would you like to make time for?'
      : 'Choose one priority for today.'
  const minutes = lengthOf(t, recommend(s))
  const prefix = behind
    ? p.Empathy >= 50
      ? 'Plans change. Let’s reset. '
      : 'This is overdue. '
    : p.Empathy >= 65
      ? 'One thing at a time. '
      : ''
  const action =
    p.Directness > 60 ? 'Start' : p.Directness < 35 ? 'How about' : 'Let’s try'
  const body =
    action +
    ' ' +
    minutes +
    ' min on “' +
    t.title +
    '”' +
    (action === 'How about' ? '?' : '.')
  return (
    prefix +
    body +
    (p.Firmness >= 65
      ? ' Stay with it until the timer ends.'
      : p.Firmness < 30
        ? ' You can adjust the goal as you go.'
        : '') +
    (p.Humor >= 50 ? ' Your notifications can survive the suspense.' : '') +
    (p.Detail >= 55
      ? ' Clear your space, pick the smallest first step and check in halfway.'
      : '')
  )
}
export function finish(s: Data, success: boolean): Data {
  const f = s.focus
  if (!f) return s
  const task = s.tasks.find((t) => t.id === f.taskId)
  const track = s.adaptive && task && !task.sample
  return {
    ...s,
    focus: undefined,
    sessions:
      task && !task.sample && Number.isFinite(f.start)
        ? [
            ...s.sessions,
            {
              id: uid(),
              task: task.id,
              title: task.title,
              category: task.category,
              day: dayKey(new Date(f.start)),
              minutes:
                Math.round(
                  Math.max(0, Math.min(Date.now(), f.end) - f.start) / 600,
                ) / 100,
              start: f.start,
              success,
            },
          ]
        : s.sessions,
    tasks: s.tasks.map((t) =>
      t.id === f.taskId && success
        ? { ...t, done: true, completedAt: Date.now() }
        : t,
    ),
    outcomes: track
      ? [...s.outcomes, { id: uid(), style: f.style, success }].slice(-30)
      : s.outcomes,
    snooze: { ...s.snooze, ['auto' + f.taskId]: Number.MAX_SAFE_INTEGER },
  }
}
export function saveReview(
  s: Data,
  day: string,
  review: Review,
  carry: string[],
): Data {
  const moved = s.tasks.filter(
    (t) =>
      t.day === day &&
      !t.done &&
      carry.includes(t.id) &&
      !s.tasks.some((other) => other.movedFrom === t.id),
  )
  const ids = new Map(moved.map((t) => [t.id, uid()]))
  return {
    ...s,
    reviews: { ...s.reviews, [day]: review },
    tasks: [
      ...s.tasks,
      ...moved.map((t) => ({
        ...t,
        day: shift(day, 1),
        id: ids.get(t.id)!,
        after: ids.get(t.after ?? '') ?? t.after,
        movedFrom: t.id,
      })),
    ],
  }
}
export function rename(text: string) {
  return text
    .trim()
    .match(
      /^(?:please )?(?:name yourself|call yourself|your name is)\s+(.{1,24}?)\s*[!.]?$/i,
    )?.[1]
    .trim()
}
export function breakMinutes(s: Data) {
  const recent = s.sessions.slice(-5)
  if (!s.adaptive || !recent.length) return 5
  const minutes = recent.reduce((n, e) => n + e.minutes, 0) / recent.length
  return Math.min(
    15,
    Math.max(
      3,
      Math.round(minutes / 5) + recent.filter((e) => !e.success).length,
    ),
  )
}
