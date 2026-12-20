import {
  clock,
  dayKey,
  shift,
  forDay,
  localDay,
  uid,
  type Task,
  type Data,
} from './model.ts'
export const minute = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
export const total = (tasks: { minutes: number }[]) =>
  tasks.reduce((sum, t) => sum + t.minutes, 0)
export function bounds(rules: string, task: Task) {
  let low = 0,
    high = 1440
  for (const line of rules.split('\n')) {
    const match = line.match(
      /(?:never |don't |do not |no )?(?:schedule )?(.+?)\s+(before|after)\s+(\d{1,2})(?::(\d\d))?\s*(am|pm)?/i,
    )
    if (!match) continue
    const [, item, when, h, m, ampm] = match
    const word = item.toLowerCase().trim().replace(/s$/, '')
    if (
      !['all', 'anything', 'task', 'work item', '*'].includes(word) &&
      !(task.title + ' ' + task.category).toLowerCase().includes(word)
    )
      continue
    const n =
      (ampm ? (+h % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0) : +h) * 60 +
      Number(m || 0)
    if (n > 1440 || +(m || 0) > 59) continue
    if (when.toLowerCase() === 'before') low = Math.max(low, n)
    else high = Math.min(high, n)
  }
  return { low, high }
}
export function violation(task: Task, s: Data) {
  const { low, high } = bounds(s.prefs.rules, task)
  if (minute(task.time) < low || minute(task.time) + task.minutes > high)
    return (
      'Choose a time within ' +
      clock(low) +
      '–' +
      clock(high) +
      ' for this task.'
    )
  let after = task.after
  const seen = new Set([task.id])
  while (after) {
    if (seen.has(after)) return 'A task cannot depend on itself.'
    seen.add(after)
    const parent = s.tasks.find((t) => t.id === after)
    if (
      parent &&
      !parent.done &&
      (parent.day > task.day ||
        (parent.day === task.day &&
          minute(parent.time) + parent.minutes > minute(task.time)))
    )
      return 'Schedule this after ' + parent.title + '.'
    after = parent?.after
  }
}
export function estimate(s: Data, t: Task) {
  const matches = s.sessions.filter(
    (x) => x.success && x.category === t.category && x.minutes >= 1,
  )
  const exact = matches.filter(
    (x) => x.title.toLowerCase() === t.title.toLowerCase(),
  )
  const list = (exact.length ? exact : matches).slice(-10)
  return list.length ? Math.round(total(list) / list.length) : undefined
}
export function stepsFor(title: string) {
  const topic = title.trim()
  const actions = /study|read|exam|learn/i.test(topic)
    ? [
        'Choose one section',
        'Read and highlight key points',
        'Recall three ideas without notes',
        'Review the gaps',
      ]
    : /clean|organize|tidy/i.test(topic)
      ? [
          'Gather supplies',
          'Clear one surface',
          'Sort what belongs here',
          'Put everything away',
        ]
      : /workout|exercise|train|run/i.test(topic)
        ? [
            'Prepare water and equipment',
            'Warm up gently',
            'Complete one set at a comfortable pace',
            'Cool down',
          ]
        : /write|draft|article|essay|report/i.test(topic)
          ? [
              'List the audience and main point',
              'Outline three sections',
              'Write a rough draft',
              'Proofread and share',
            ]
          : [
              'Define what done means for ' + topic,
              'Gather the materials and open the workspace',
              'Spend five minutes on the first action',
              'Check the result and note the next step',
            ]
  return actions.map((label) => ({ label, done: false }))
}
export function makeTask(
  title: string,
  day: string,
  time = '09:00',
  minutes = 25,
): Task {
  return {
    title,
    day,
    time,
    id: uid(),
    category: 'Personal',
    done: false,
    minutes,
  }
}
export function cloneTask(t: Task, day: string): Task {
  return {
    ...t,
    id: uid(),
    day,
    done: false,
    completedAt: undefined,
    sample: false,
    after: undefined,
    movedFrom: undefined,
    steps: t.steps?.map((x) => ({ ...x, done: false })),
  }
}
export function nextMonday(day: string) {
  return shift(day, 7 - ((localDay(day).getDay() + 6) % 7))
}
export type PlanMode = 'Rebalance' | 'Essentials' | 'Next week'
export function propose(
  s: Data,
  day: string,
  mode: PlanMode,
  now = new Date(),
) {
  const tasks = forDay(s, day).filter((t) => !t.done && !t.sample)
  const weekly = mode === 'Next week'
  const startDay = weekly ? nextMonday(day) : day
  const fallback = tasks
    .slice()
    .sort(
      (a, b) => Number(b.urgent) - Number(a.urgent) || a.minutes - b.minutes,
    )[0]
  const keep = new Set(tasks.filter((t) => t.important).map((t) => t.id))
  if (!keep.size && fallback) keep.add(fallback.id)
  const queue = weekly
    ? s.templates
        .flatMap((t) =>
          [0, 1, 2, 3, 4].map((i) => cloneTask(t, shift(startDay, i))),
        )
        .filter(
          (t) =>
            !s.tasks.some(
              (x) => x.day === t.day && x.title === t.title && !x.sample,
            ),
        )
    : [...tasks]
  for (let i = 0; i < tasks.length; i++)
    for (const t of tasks) if (keep.has(t.id) && t.after) keep.add(t.after)
  const moved: Task[] = [],
    unplaced: Task[] = []
  const ids = new Set(queue.map((t) => t.id))
  const fixed = s.tasks.filter((t) => !ids.has(t.id) && !t.sample)
  while (queue.length) {
    const rank = (t: Task) =>
      Number(keep.has(t.id)) * 8 +
      Number(!!t.urgent) * 4 +
      Number(!!t.demanding) * 2
    queue.sort((a, b) => rank(b) - rank(a))
    const index = queue.findIndex(
      (t) => !queue.some((other) => other.id === t.after),
    )
    if (index < 0) {
      unplaced.push(...queue)
      break
    }
    const [t] = queue.splice(index, 1)
    const parent = [...fixed, ...moved].find((x) => x.id === t.after)
    if (t.after && ids.has(t.after) && !parent) {
      unplaced.push(t)
      continue
    }
    const { low, high } = bounds(s.prefs.rules, t)
    let placed = false
    const deferred = mode === 'Essentials' && !keep.has(t.id)
    for (let d = deferred ? 1 : 0; d < (weekly ? 1 : 8) && !placed; d++) {
      const date = shift(t.day, d)
      if (parent && !parent.done && parent.day > date) continue
      const used = [...fixed, ...moved].filter((x) => x.day === date)
      if (total(used) + t.minutes > s.prefs.capacity) continue
      const earliest = Math.max(
        low,
        date === dayKey(now) ? now.getHours() * 60 + now.getMinutes() : 480,
        parent && !parent.done && parent.day === date
          ? minute(parent.time) + parent.minutes
          : 0,
      )
      const goal = t.demanding
        ? peakHour(s) * 60
        : weekly
          ? minute(t.time)
          : earliest
      let best = -1
      for (
        let n = Math.ceil(earliest / 5) * 5;
        n + t.minutes <= Math.min(high, 22 * 60);
        n += 5
      ) {
        if (
          used.some(
            (x) =>
              minute(x.time) < n + t.minutes && minute(x.time) + x.minutes > n,
          )
        )
          continue
        if (best === -1 || Math.abs(n - goal) < Math.abs(best - goal)) best = n
      }
      if (best >= 0) {
        moved.push({ ...t, day: date, time: clock(best) })
        placed = true
      }
    }
    if (!placed) unplaced.push(t)
  }
  return {
    moved: moved.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time)),
    unplaced,
    apply: () => [
      ...s.tasks.filter((t) => !moved.some((x) => x.id === t.id)),
      ...moved,
    ],
  }
}
export function debt(s: Data, day: string) {
  const moved = new Set(s.tasks.map((t) => t.movedFrom))
  const overdue = total(
    s.tasks.filter(
      (t) => !t.done && !t.sample && t.day <= day && !moved.has(t.id),
    ),
  )
  const tomorrow = total(
    forDay(s, shift(day, 1)).filter((t) => !t.done && !t.sample),
  )
  return { overdue, tomorrow, room: s.prefs.capacity - overdue - tomorrow }
}

export function peakHour(s: Data) {
  const counts = new Map<number, number>()
  for (const x of s.sessions.slice(-60)) {
    if (!x.success || x.minutes < 5) continue
    const hour = new Date(x.start).getHours()
    counts.set(hour, (counts.get(hour) || 0) + 1)
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0]
  return s.adaptive && best && best[1] >= 3 ? best[0] : s.prefs.peak
}
