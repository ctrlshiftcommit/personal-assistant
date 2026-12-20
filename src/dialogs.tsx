import { TaskTools } from './Planner'
import { violation, cloneTask } from './planning'
import type { Patch } from './schema'
import notices from '../NOTICE.txt?raw'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, X, Trash2 } from 'lucide-react'
import {
  advice,
  categories,
  clock,
  forDay,
  saveReview,
  uid,
  type Task,
  type Data,
} from './model'

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={() => {
        ;(document.activeElement as HTMLElement)?.blur()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalBody">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function TaskEditor({
  s,
  patch,
  draft,
  date,
  save,
  remove,
}: {
  s: Data
  patch: Patch
  draft?: Task
  date: string
  save: (t: Task) => void
  remove: () => void
}) {
  const now = new Date()
  const [t, change] = useState<Task>(
    () =>
      draft ?? {
        day: date,
        time: clock(now.getHours() * 60 + now.getMinutes()),
        minutes: 30,
        title: '',
        category: 'Personal',
        done: false,
        id: uid(),
      },
  )
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault()
        if (t.title.trim() && !violation(t, s))
          save({ ...t, title: t.title.trim(), sample: false })
      }}
    >
      <label>
        Task name
        <input
          required
          autoFocus
          value={t.title}
          maxLength={100}
          placeholder="What needs doing?"
          onChange={(e) => change({ ...t, title: e.target.value })}
        />
      </label>
      <div className="pair">
        <label>
          Date
          <input
            type="date"
            min="1900-01-01"
            max="9999-12-31"
            required
            value={t.day}
            onChange={(e) => change({ ...t, day: e.target.value })}
          />
        </label>
        <label>
          Start time
          <input
            type="time"
            required
            value={t.time}
            onChange={(e) => change({ ...t, time: e.target.value })}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          Minutes
          <input
            type="number"
            min={1}
            max={720}
            required
            value={t.minutes || ''}
            onChange={(e) => change({ ...t, minutes: Number(e.target.value) })}
          />
        </label>
        <label>
          Category
          <select
            value={t.category}
            onChange={(e) =>
              change({ ...t, category: e.target.value as Task['category'] })
            }
          >
            {categories.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
      </div>
      <TaskTools
        {...{ s, t, change }}
        template={() => {
          patch({ templates: [...s.templates, cloneTask(t, t.day)] })
          alert('Template saved')
        }}
      />
      <button className="primary" disabled={!t.title.trim()}>
        Save task
      </button>
      {draft && (
        <button className="danger" type="button" onClick={remove}>
          <Trash2 size={16} />
          Delete task
        </button>
      )}
    </form>
  )
}
export function ReviewForm({
  s,
  date,
  save,
}: {
  s: Data
  date: string
  save: (data: Data) => void
}) {
  const [review, change] = useState(
    s.reviews[date] ?? { win: '', obstacle: '', change: '' },
  )
  const [carry, choose] = useState<string[]>([])
  const tasks = forDay(s, date).filter(
    (t) => !t.done && !s.tasks.some((u) => u.movedFrom === t.id),
  )
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault()
        save(saveReview(s, date, review, carry))
      }}
    >
      <small>{date} · Private on this device</small>
      <label>
        What went well?
        <textarea
          value={review.win}
          onChange={(e) => change({ ...review, win: e.target.value })}
        />
      </label>
      <label>
        What got in the way?
        <textarea
          value={review.obstacle}
          onChange={(e) => change({ ...review, obstacle: e.target.value })}
        />
      </label>
      <label>
        What will you change tomorrow?
        <textarea
          value={review.change}
          onChange={(e) => change({ ...review, change: e.target.value })}
        />
      </label>
      {!!tasks.length && (
        <div>
          Copy unfinished tasks to the next day
          {tasks.map((t) => (
            <label key={t.id} className="switch">
              <input
                type="checkbox"
                checked={carry.includes(t.id)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...carry, t.id]
                      : carry.filter((id) => t.id !== id),
                  )
                }
              />
              {t.title}
            </label>
          ))}
        </div>
      )}
      <button className="primary">Save review</button>
    </form>
  )
}
type SettingsPage = 'Settings' | 'Customize home' | 'Coach personality'
export function Preferences({
  s,
  patch,
  page,
  apiKey,
  setKey,
}: {
  s: Data
  patch: (p: Partial<Data>) => void
  page: SettingsPage
  show: (page: SettingsPage) => void
  apiKey: string
  setKey: (value: string) => void
}) {
  if (page === 'Customize home')
    return (
      <div className="fields">
        <p>
          The first visible section gets the most space. On mobile, sections
          stack in order.
        </p>
        {s.layout.map((name, i) => {
          const visible = !s.hidden.includes(name)
          function move(j: number) {
            const layout = [...s.layout]
            ;[layout[i], layout[j]] = [layout[j], layout[i]]
            patch({ layout })
          }
          return (
            <div className="between" key={name}>
              <label className="switch">
                <input
                  type="checkbox"
                  disabled={visible && s.hidden.length === 2}
                  checked={visible}
                  onChange={() =>
                    patch({
                      hidden: visible
                        ? [...s.hidden, name]
                        : s.hidden.filter((n) => n !== name),
                    })
                  }
                />
                {name}
              </label>
              <div>
                <button
                  className="icon"
                  aria-label={'Move ' + name + ' up'}
                  disabled={!i}
                  onClick={() => move(i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  className="icon"
                  aria-label={'Move ' + name + ' down'}
                  disabled={i === 2}
                  onClick={() => move(i + 1)}
                >
                  <ArrowDown />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    )
  if (page === 'Coach personality') {
    const sample: Task = {
      title: 'Read a chapter',
      day: '',
      minutes: 30,
      done: false,
      category: 'Study',
      id: '',
      time: '',
    }
    return (
      <div className="fields">
        <label>
          Coach name
          <input
            maxLength={24}
            defaultValue={s.name}
            onBlur={(e) => {
              const name = e.target.value.trim() || 'Luma'
              patch({ name, named: true })
              e.target.value = name
            }}
          />
        </label>
        {(Object.keys(s.personality) as (keyof Data['personality'])[]).map(
          (k) => (
            <label key={k}>
              <span className="between">
                {k}
                <small>{s.personality[k]}%</small>
              </span>
              <input
                type="range"
                value={s.personality[k]}
                onChange={(e) =>
                  patch({
                    personality: { ...s.personality, [k]: +e.target.value },
                  })
                }
              />
            </label>
          ),
        )}
        <div className="block">
          <small>Preview</small>
          <p>{advice(s, sample, true)}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="fields">
      <label>
        Your first name
        <input
          value={s.user}
          maxLength={20}
          placeholder="Optional"
          onChange={(e) => patch({ user: e.target.value })}
        />
      </label>
      {(
        [
          [
            'proactive',
            'In-app check-ins',
            'Show due tasks, focus check-ins and evening reminders.',
          ],
          [
            'adaptive',
            'Adaptive coaching',
            'Learn from your last 30 focus sessions. Switch off to pause learning and suggestions based on history.',
          ],
          [
            'autoFocus',
            'Automatic OLED focus',
            'Enter focus on Now when a scheduled task is due. Sample tasks are excluded.',
          ],
        ] as const
      ).map(([k, label, info]) => (
        <div key={k}>
          <label className="switch">
            <input
              type="checkbox"
              checked={s[k]}
              onChange={() => patch({ [k]: !s[k] })}
            />
            {label}
          </label>
          <small>{info}</small>
        </div>
      ))}
      {s.prefs.provider === 'Groq' && (
        <details>
          <summary>Optional Groq chat</summary>
          <p>
            Leave blank for offline coaching. When enabled, chat requests send
            your message, coach name, tone settings and next task title and
            duration to Groq. See Privacy & backups for context sharing options.
            Your key is kept in memory until reload.
          </p>
          <label>
            Session API key
            <input
              type="password"
              autoComplete="off"
              placeholder="gsk_…"
              value={apiKey}
              onChange={(e) => setKey(e.target.value.trim())}
            />
          </label>
          {apiKey && (
            <button className="link" onClick={() => setKey('')}>
              Disconnect
            </button>
          )}
        </details>
      )}
      <details>
        <summary>Open-source licenses</summary>
        <p style={{ fontSize: 13 }}>{notices}</p>
      </details>
      <small>
        Plans, notes and conversations are saved locally on this device.
        Clearing app or site data removes them.
      </small>
    </div>
  )
}
