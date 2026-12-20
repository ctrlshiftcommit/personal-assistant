import { dayKey, forDay, shift, uid, type Data } from './model.ts'
import type { Automation } from './schema.ts'
import { entry, upcoming } from './records.ts'
import { makeTask, violation, minute, debt } from './planning.ts'
export function reminders(s: Data, now: Date) {
  if (!s.proactive) return []
  const today = dayKey(now)
  const time = now.getHours() * 60 + now.getMinutes()
  const lastWater = s.entries.find((e) => e.kind === 'Water' && e.day === today)
  const list = upcoming(s, today)
  const week = now.getDay() === 0 && s.templates.length
  if (
    s.sessions.length >= 3 &&
    s.sessions.slice(-3).every((x) => !x.success) &&
    s.sessions.at(-1)?.day === today
  )
    list.push({
      id: 'reset',
      text: 'Three sessions ended early. Try a lighter plan?',
    })
  if (time >= 1020 && time < 1200 && debt(s, today).room < 0)
    list.push({
      id: 'debt',
      text: 'Unfinished work exceeds tomorrow’s capacity. Review your priorities.',
    })
  if (week)
    list.push({
      id: 'week',
      text: 'Sunday planning · review next week’s proposal',
    })
  if (
    s.prefs.water &&
    time >= 480 &&
    time <= 1320 &&
    (!lastWater || +now - lastWater.at >= s.prefs.water * 60000)
  )
    list.push({
      id: 'water' + Math.floor(time / s.prefs.water),
      text: 'Take a water break',
    })
  if (
    s.prefs.mealtime &&
    time >= minute(s.prefs.mealtime) &&
    !s.entries.some((e) => e.day === today && e.kind === 'Meal')
  )
    list.push({ id: 'meal', text: 'Time for a meal check-in' })
  if (s.queue.length && typeof navigator !== 'undefined' && navigator.onLine)
    list.push({
      id: 'queue',
      text: 'Connection available · review queued messages',
    })
  return list.filter((x) => !s.snooze[today + x.id])
}
export function runRules(s: Data, now: Date, trigger?: Automation['trigger']) {
  const today = dayKey(now)
  const open = forDay(s, today).some((t) => !t.sample && !t.done)
  const messages: string[] = [],
    tasks = [...s.tasks],
    entries = [...s.entries]
  const automations = s.automations.map((a) => {
    if (!a.active || a.last === today) return a
    if (
      (a.condition === 'Weekdays' && [0, 6].includes(now.getDay())) ||
      (a.condition === 'Open tasks' && !open) ||
      (a.condition === 'All done' && open)
    )
      return a
    if (
      trigger
        ? trigger !== a.trigger
        : !(
            (a.trigger === 'Morning' &&
              now.getHours() >= 6 &&
              now.getHours() < 12) ||
            (a.trigger === 'Evening' && now.getHours() >= 18) ||
            (a.trigger === 'Sunday' && now.getDay() === 0)
          )
    )
      return a
    if (a.action === 'Remind') messages.push(a.text)
    if (a.action === 'Capture')
      entries.unshift(entry('Thought', a.text, today, 'Automation'))
    if (a.action === 'Add task') {
      const task = makeTask(a.text, today, now.toTimeString().slice(0, 5))
      const problem = violation(task, s)
      if (problem) messages.push(problem)
      else tasks.push(task)
    }
    return { ...a, last: today }
  })
  return {
    messages,
    changes: automations.some((a, i) => a !== s.automations[i])
      ? { automations, entries, tasks }
      : undefined,
  }
}
export function triggersFor(old: Data, next: Data): Automation['trigger'][] {
  const triggers: Automation['trigger'][] = []
  if (
    old.tasks !== next.tasks &&
    next.tasks.some(
      (t) => t.done && old.tasks.some((x) => x.id === t.id && !x.done),
    )
  )
    triggers.push('Task completed')
  if (old.focus && !next.focus) triggers.push('Focus finished')
  const e = next.entries[0]
  if (e && old.entries[0] !== e && e.kind === 'Mood' && e.value <= 3)
    triggers.push('Low mood')
  return triggers
}
export function newRule(): Automation {
  return {
    id: uid(),
    active: true,
    trigger: 'Morning',
    action: 'Remind',
    condition: 'Always',
    text: '',
  }
}
export function delay(s: Data, now: number) {
  if (!s.prefs.predict) return 0
  return (
    Math.min(
      30,
      s.dismissals.filter(
        (x) => x >= +new Date(shift(dayKey(new Date(now)), -7)),
      ).length * 3,
    ) * 60000
  )
}
