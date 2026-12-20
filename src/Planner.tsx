import { clock } from './model'
import { minute, bounds } from './planning'
import { useState } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { type Data, type Task, forDay, shift, localDay } from './model'
import {
  cloneTask,
  debt,
  peakHour,
  estimate,
  makeTask,
  propose,
  stepsFor,
  violation,
  type PlanMode,
} from './planning'
import type { Shared } from './schema'
import { entry } from './records'

export function TaskTools({
  s,
  t,
  change,
  template,
}: {
  s: Data
  t: Task
  change: (t: Task) => void
  template: () => void
}) {
  const estimated = estimate(s, t)
  const steps = t.steps ?? []
  const update = (changes: Partial<Task>) => change({ ...t, ...changes })
  return (
    <>
      {estimated && (
        <button
          type="button"
          className="link"
          onClick={() => update({ minutes: estimated })}
        >
          Use past average · {estimated} min
        </button>
      )}
      <details>
        <summary>
          Priorities, dependencies & steps{' '}
          {steps.length ? '(' + steps.length + ')' : ''}
        </summary>
        <div className="fields">
          <div className="chips">
            {(['important', 'urgent', 'demanding'] as const).map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={!!t[k]}
                onClick={() => update({ [k]: !t[k] })}
              >
                {k}
              </button>
            ))}
          </div>
          <label>
            Complete after
            <select
              value={t.after ?? ''}
              onChange={(e) => update({ after: e.target.value || undefined })}
            >
              <option value="">No prerequisite</option>
              {s.tasks
                .filter((x) => x.id !== t.id && !x.sample && !x.done)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} · {x.day}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Goal
            <select
              value={t.goal ?? ''}
              onChange={(e) => update({ goal: e.target.value })}
            >
              <option value="">Independent</option>
              {s.entries
                .filter((x) => x.kind === 'Goal')
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.text}
                  </option>
                ))}
            </select>
          </label>
          {steps.map((step, i) => (
            <div className="inline" key={i}>
              <input
                type="checkbox"
                checked={step.done}
                onChange={() =>
                  update({
                    steps: steps.map((x, n) =>
                      n === i ? { ...x, done: !x.done } : x,
                    ),
                  })
                }
              />
              <input
                aria-label="Step"
                value={step.label}
                onChange={(e) =>
                  update({
                    steps: steps.map((x, n) =>
                      n === i ? { ...x, label: e.target.value } : x,
                    ),
                  })
                }
              />
              <button
                type="button"
                aria-label="Remove step"
                onClick={() =>
                  update({ steps: steps.filter((_, n) => i !== n) })
                }
              >
                <X />
              </button>
            </div>
          ))}
          <div className="actions">
            <button
              type="button"
              className="link"
              disabled={!t.title || !!steps.length}
              onClick={() => update({ steps: stepsFor(t.title) })}
            >
              Break it down
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                update({ steps: [...steps, { label: '', done: false }] })
              }
            >
              Add step
            </button>
          </div>
          <button
            type="button"
            disabled={!t.title.trim()}
            className="secondary"
            onClick={template}
          >
            Save as template
          </button>
        </div>
      </details>
      {violation(t, s) && <small className="warning">{violation(t, s)}</small>}
    </>
  )
}
export function Planner({
  s,
  patch,
  today,
  close,
  edit,
}: { close: () => void; edit: (t: Task) => void } & Shared) {
  const [mode, set] = useState<PlanMode>(
    localDay(today).getDay() === 0 && s.templates.length
      ? 'Next week'
      : 'Rebalance',
  )
  const [available, minutes] = useState(60)
  const proposal = propose(s, today, mode)
  const { overdue, tomorrow, room } = debt(s, today)
  const tasks = forDay(s, today).filter((t) => !t.done && !t.sample)
  const [error, fail] = useState('')
  return (
    <div className="fields">
      <small>
        {today} · {overdue} min unfinished through this date · {tomorrow} min
        tomorrow.{' '}
        {room < 0
          ? -room + ' min above capacity if carried.'
          : room + ' min spare after carry-forward.'}
      </small>
      <div className="chips">
        {(['Rebalance', 'Essentials', 'Next week'] as const).map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => set(m)}>
            {m}
          </button>
        ))}
      </div>
      <small>
        {mode === 'Essentials'
          ? 'Keep important work and prerequisites, or the shortest urgent task. Defer the rest.'
          : mode === 'Next week'
            ? 'Repeat saved templates on weekdays next week.'
            : 'Move open tasks into free slots, favoring your peak hours for demanding work.'}
      </small>
      {proposal.moved.map((t) => {
        const old = s.tasks.find((x) => x.id === t.id)
        return (
          <div key={t.id} className="between">
            <strong>{t.title}</strong>
            <small>
              {old?.time} → {t.day.slice(5)} · {t.time}
            </small>
          </div>
        )
      })}
      {proposal.unplaced.map((t) => (
        <small className="warning" key={t.id}>
          {t.title} · No free slot
        </small>
      ))}
      {!proposal.moved.length && !proposal.unplaced.length && (
        <small>
          {mode === 'Next week'
            ? 'No new templates to schedule. Save one in the task editor.'
            : 'Add a task to preview a schedule. Samples are excluded.'}
        </small>
      )}
      <button
        className="primary"
        disabled={!proposal.moved.length || !!proposal.unplaced.length}
        onClick={() => {
          patch({ tasks: proposal.apply() })
          close()
        }}
      >
        Approve {proposal.moved.length} changes
      </button>
      {peakHour(s) !== s.prefs.peak && (
        <small>
          Frequent successful sessions suggest {peakHour(s)}:00. Pause adaptive
          coaching to use your chosen hour.
        </small>
      )}
      <div className="pair">
        <label>
          Peak hour
          <select
            value={s.prefs.peak}
            onChange={(e) =>
              patch({ prefs: { ...s.prefs, peak: +e.target.value } })
            }
          >
            {Array.from({ length: 21 }, (_, i) => (
              <option key={i} value={i}>
                {i}:00
              </option>
            ))}
          </select>
        </label>
        <label>
          Daily capacity
          <select
            value={s.prefs.capacity}
            onChange={(e) =>
              patch({ prefs: { ...s.prefs, capacity: +e.target.value } })
            }
          >
            {[120, 240, 360, 480, 600, 720, 840].map((n) => (
              <option key={n} value={n}>
                {n / 60} h
              </option>
            ))}
          </select>
        </label>
      </div>
      <details open>
        <summary>Priority matrix</summary>
        <label>
          Available time · {available} min
          <input
            type="range"
            value={available}
            min="5"
            max="360"
            step="5"
            onChange={(e) => minutes(+e.target.value)}
          />
        </label>
        <div className="matrix">
          {['Later', 'Urgent', 'Important', 'Do first'].map((label, i) => (
            <div className="block" key={i}>
              <strong>{label}</strong>
              {tasks
                .filter(
                  (t) => 2 * Number(!!t.important) + Number(!!t.urgent) === i,
                )
                .map((t) => (
                  <button
                    key={t.id}
                    className={t.minutes <= available ? 'link' : 'dim'}
                    onClick={() => edit(t)}
                  >
                    {t.title} · {t.minutes}m
                  </button>
                ))}
            </div>
          ))}
        </div>
      </details>
      <details open>
        <summary>Task templates</summary>
        <small>
          Save a template from the task editor, then tap it to add a copy.
        </small>
        {s.templates.map((t) => (
          <div key={t.id} className="between">
            <button
              className="link"
              onClick={() => {
                const task = cloneTask(t, today)
                const problem = violation(task, s)
                if (problem) return fail(problem)
                patch({ tasks: [...s.tasks, task] })
                close()
              }}
            >
              <Plus />
              {t.title}
            </button>
            <button
              aria-label="Remove template"
              className="icon"
              onClick={() =>
                patch({ templates: s.templates.filter((x) => x !== t) })
              }
            >
              <X />
            </button>
          </div>
        ))}
        {error}
      </details>
    </div>
  )
}
export function Goals({ s, today, patch }: Shared) {
  const [text, type] = useState(''),
    [end, until] = useState(shift(today, 365)),
    [milestones, write] = useState('')
  const [error, fail] = useState('')
  return (
    <div className="fields">
      <label>
        Goal
        <input
          placeholder="Publish a book"
          value={text}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <label>
        Target date
        <input
          type="date"
          min={today}
          value={end}
          onChange={(e) => until(e.target.value)}
        />
      </label>
      <label>
        Monthly, weekly, then daily milestones
        <textarea
          value={milestones}
          placeholder={'One milestone per line'}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button
        className="primary"
        disabled={!text.trim() || end < today}
        onClick={() => {
          const goal = { ...entry('Goal', text.trim(), today), until: end }
          const labels = milestones.split('\n').filter((x) => x.trim())
          const suggested = stepsFor(text)
          const timeline = labels.length
            ? labels.map((label, i) => ({
                label,
                days: [30, 7, 0][Math.min(2, i)],
              }))
            : [
                { label: suggested[0].label, days: 0 },
                { label: suggested[1].label, days: 7 },
                { label: suggested[2].label, days: 30 },
                { label: 'Review progress · ' + text, days: Infinity },
              ]
          const tasks = timeline.map(({ label, days }) => ({
            ...makeTask(
              label,
              days === Infinity || shift(today, days) > end
                ? end
                : shift(today, days),
              '10:00',
            ),
            goal: goal.id,
            important: true,
          }))
          const occupied = [...s.tasks.filter((t) => !t.sample)]
          for (const task of tasks) {
            const { low, high } = bounds(s.prefs.rules, task)
            let slot = Math.max(600, low)
            while (
              slot + task.minutes <= high &&
              occupied.some(
                (t) =>
                  t.day === task.day &&
                  minute(t.time) < slot + task.minutes &&
                  minute(t.time) + t.minutes > slot,
              )
            )
              slot += 5
            if (slot + task.minutes > high)
              return fail(
                'No free slot after 10 AM for ' +
                  task.title +
                  '. Choose a different target or adjust your schedule.',
              )
            task.time = clock(slot)
            occupied.push(task)
          }
          const problem = tasks.map((t) => violation(t, s)).find(Boolean)
          if (problem) return fail(problem)
          patch({
            entries: [goal, ...s.entries],
            tasks: [...s.tasks, ...tasks],
          })
          type('')
          write('')
          fail('')
        }}
      >
        Create goal & tasks
        <ArrowRight size={16} />
      </button>
      {error}
      {s.entries
        .filter((e) => e.kind === 'Goal')
        .map((e) => {
          const tasks = s.tasks.filter((t) => t.goal === e.id)
          const done = tasks.filter((t) => t.done).length
          const days = Math.max(
            1,
            Math.round((+localDay(today) - +localDay(e.day)) / 86400000) + 1,
          )
          return (
            <div key={e.id} className="block">
              <h3>{e.text}</h3>
              <small>
                Target {e.until} · {done}/{tasks.length} done
              </small>
              <progress max={tasks.length || 1} value={done} />
              <small>
                {done === tasks.length && done
                  ? 'Reached'
                  : done
                    ? 'At this pace · ' +
                      shift(
                        today,
                        Math.ceil((days * (tasks.length - done)) / done),
                      )
                    : 'Complete a milestone for a forecast'}
              </small>
              {tasks.map((t) => (
                <p key={t.id}>
                  {t.done ? '✓ ' : ''}
                  {t.title} · {t.day}
                </p>
              ))}
            </div>
          )
        })}
    </div>
  )
}
