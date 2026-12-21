import { system } from '../src/prompt.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createData,
  dayKey,
  shift,
  forDay,
  finish,
  recommend,
  dueTask,
  priority,
  saveReview,
  promptFor,
  rename,
  lengthOf,
} from '../src/model.ts'

const now = new Date(2026, 0, 31, 10, 5)
const today = dayKey(now)
const state = () => {
  const s = createData(now)
  const task = {
    ...s.tasks[1],
    sample: false,
    title: 'Draft proposal',
    time: '10:00',
  }
  return { ...s, tasks: [task] }
}

test('local calendar rolls over at month, leap day and year boundaries', () => {
  assert.equal(shift(today, 1), '2026-02-01')
  assert.equal(shift('2024-03-01', -1), '2024-02-29')
  assert.equal(shift('2026-01-01', -1), '2025-12-31')
})
test('Coach rename commands respect the chosen name', () => {
  assert.equal(rename('Name yourself Nova!'), 'Nova')
  assert.equal(rename('please call yourself Blue Moon'), 'Blue Moon')
  assert.equal(rename('how do you name yourself?'), undefined)
})
test('priority picks ongoing work before overdue and upcoming tasks', () => {
  const [task] = state().tasks
  const earlier = { ...task, time: '07:00' }
  assert.equal(priority([earlier, task], +now), task)
  assert.equal(priority([earlier, { ...task, done: true }], +now), earlier)
})
test('reminders respect dismissal and settings, samples never trigger auto-focus', () => {
  const s = state()
  assert.equal(promptFor(s, now).task, s.tasks[0])
  assert.equal(promptFor({ ...s, proactive: false }, now), undefined)
  assert.equal(
    promptFor({ ...s, snooze: { [s.tasks[0].id]: Infinity } }, now),
    undefined,
  )
  assert.equal(dueTask(s, now), undefined)
  assert.equal(dueTask({ ...s, autoFocus: true }, now), s.tasks[0])
  assert.equal(dueTask({ ...createData(now), autoFocus: true }, now), undefined)
  assert.equal(promptFor(s, new Date(2026, 0, 31, 12)).label, 'Running behind')
})
test('quitting stops auto-reentry, adjusts approach and records no fake completion', () => {
  const s = state(),
    task = s.tasks[0]
  const result = finish(
    { ...s, autoFocus: true, focus: { taskId: task.id, style: recommend(s) } },
    false,
  )
  assert.equal(result.tasks[0].done, false)
  assert.equal(dueTask(result, now), undefined)
  assert.equal(recommend(result), 'Quick start')
  assert.equal(lengthOf(task, recommend(result)), 5)
  assert.equal(lengthOf({ ...task, minutes: 2 }, 'Short sprint'), 2)
  const done = finish(
    { ...result, focus: { taskId: task.id, style: recommend(result) } },
    true,
  )
  assert.equal(done.tasks[0].done, true)
  assert.equal(recommend(done), 'Quick start')
  assert.equal(recommend({ ...done, adaptive: false }), 'Full session')
})
test('history is bounded and excludes samples and paused learning', () => {
  const s = state()
  const focus = { taskId: s.tasks[0].id, style: 'Full session' }
  const outcomes = Array(30).fill({ style: 'Short sprint', success: true })
  assert.equal(finish({ ...s, outcomes, focus }, true).outcomes.length, 30)
  assert.equal(
    finish({ ...s, focus, adaptive: false }, false).outcomes.length,
    0,
  )
  const demo = createData(now)
  assert.equal(
    finish({ ...demo, focus: { ...focus, taskId: demo.tasks[1].id } }, true)
      .outcomes.length,
    0,
  )
})
test('review copies only selected unfinished items, with no duplicate on resave', () => {
  const s = createData(now),
    carry = s.tasks.slice(0, 2).map((t) => t.id)
  const reviewed = saveReview(
    saveReview(s, today, { win: 'A' }, carry),
    today,
    { win: 'B' },
    carry,
  )
  assert.equal(forDay(reviewed, shift(today, 1)).length, 1)
  assert.equal(forDay(reviewed, today).length, 4)
  assert.equal(reviewed.reviews[today].win, 'B')
})
test('each personality control changes the provider prompt', () => {
  const s = state()
  for (const k in s.personality) {
    const response = (value) =>
      system(
        { ...s, personality: { ...s.personality, [k]: value } },
        s.tasks[0],
        true,
      )
    assert.notEqual(response(0), response(100), k)
  }
})
test('an example never displaces a real task as a coaching priority', () => {
  const s = state()
  const example = { ...s.tasks[0], sample: true }
  const real = { ...s.tasks[0], time: '14:00' }
  assert.equal(priority([example, real], +now), real)
})
