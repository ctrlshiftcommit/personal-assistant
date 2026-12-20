import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Trash2,
  SlidersHorizontal,
  Plus,
} from 'lucide-react'
import {
  dayKey,
  localDay,
  shift,
  forDay,
  advice,
  uid,
  rename,
  recommend,
  styles,
  lengthOf,
  type Task,
  type Data,
} from './model'
import { Orb } from './Scene'
type Props = { s: Data; today: string }
type Patch = (changes: Partial<Data>) => void
export function Timeline({
  s,
  day,
  select,
  today,
  children,
}: Props & {
  day: string
  select: (date: string) => void
  children: React.ReactNode
}) {
  const current = localDay(day)
  const first = new Date(current.getFullYear(), current.getMonth(), 1)
  const start = shift(dayKey(first), -first.getDay())
  const dates = Array.from({ length: 42 }, (_, i) => shift(start, i))
  const step = (delta: number) =>
    select(
      dayKey(new Date(current.getFullYear(), current.getMonth() + delta, 1)),
    )
  return (
    <>
      <h1>Timeline</h1>
      <div className="columns">
        <div className="block calendar">
          <div className="between">
            <button
              aria-label="Previous month"
              className="icon"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </button>
            <h3>
              {first.toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </h3>
            <button
              aria-label="Next month"
              className="icon"
              onClick={() => step(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="grid">
            {'SMTWTFS'.split('').map((n, i) => (
              <small key={i}>{n}</small>
            ))}
            {dates.map((d) => (
              <button
                key={d}
                className={
                  (day === d ? 'selected ' : d === today ? 'today ' : '') +
                  (d.slice(0, 7) !== day.slice(0, 7) ? 'dim' : '')
                }
                onClick={() => select(d)}
                aria-label={d}
              >
                {Number(d.slice(-2))}
                {s.tasks.some((t) => t.day === d) && <i />}
              </button>
            ))}
          </div>
          <button className="link" onClick={() => select(today)}>
            Jump to today
          </button>
        </div>
        {children}
      </div>
    </>
  )
}
export function Insights({ s, today }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => shift(today, i - 6))
  const week = days.map((day) => forDay(s, day).filter((t) => !t.sample))
  const tasks = week.flat(),
    done = tasks.filter((t) => t.done)
  return (
    <>
      <h1>Insights</h1>
      <div className="columns">
        <section className="block">
          <h2>Last 7 days</h2>
          <p>
            {done.length} of {tasks.length} tasks complete ·{' '}
            {done.reduce((m, t) => m + t.minutes, 0)} planned minutes completed
          </p>
          <div className="chart">
            {week.map((list, i) => {
              const completed = list.filter((t) => t.done).length
              return (
                <div key={i}>
                  <small>
                    {completed}/{list.length}
                  </small>
                  <div>
                    <span
                      style={{
                        height: (completed / (list.length || 1)) * 100 + '%',
                      }}
                    />
                  </div>
                  <small>
                    {localDay(days[i]).toLocaleDateString('en-US', {
                      weekday: 'short',
                    })}
                  </small>
                </div>
              )
            })}
          </div>
          <small>Sample tasks are excluded.</small>
        </section>
        <section className="block">
          <h2>Coaching</h2>
          <p>
            {s.adaptive
              ? 'Suggested approach · ' + recommend(s)
              : 'Learning paused'}
          </p>
          {styles.map((style) => {
            const history = s.outcomes.filter((o) => o.style === style)
            return (
              <p className="between" key={style}>
                {style}
                <small>
                  {history.filter((o) => o.success).length} / {history.length}{' '}
                  finished
                </small>
              </p>
            )
          })}
          <small>
            Marking a task complete in focus counts as a win. Exiting early
            counts as unfinished. Your coach favors the approach with the
            highest completion rate, starting each with one assumed win and one
            miss. Up to 30 sessions are kept.
          </small>
        </section>
      </div>
    </>
  )
}
export function Memory({ s, today, patch }: Props & { patch: Patch }) {
  const [note, write] = useState('')
  return (
    <>
      <h1>Memory</h1>
      <div className="columns">
        <section className="block">
          <h2>Private notes</h2>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault()
              if (note.trim()) {
                patch({
                  notes: [
                    { day: today, text: note.trim(), id: uid() },
                    ...s.notes,
                  ],
                })
                write('')
              }
            }}
          >
            <textarea
              placeholder="Save a thought…"
              aria-label="New note"
              value={note}
              onChange={(e) => write(e.target.value)}
            />
            <button className="primary" disabled={!note.trim()}>
              <Plus />
              Save note
            </button>
          </form>
          {s.notes.map((n) => (
            <div className="note" key={n.id}>
              <div className="between">
                <small>{n.day}</small>
                <button
                  className="icon"
                  aria-label="Delete note"
                  onClick={() => {
                    if (confirm('Delete this note?'))
                      patch({ notes: s.notes.filter((i) => i.id !== n.id) })
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <p>{n.text}</p>
            </div>
          ))}
        </section>
        <section className="block">
          <h2>Daily reviews</h2>
          {!Object.keys(s.reviews).length && (
            <p>Your first reflection will appear here.</p>
          )}
          {Object.entries(s.reviews)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([day, r]) => (
              <details key={day}>
                <summary>{day}</summary>
                <small>Wins</small>
                <p>{r.win || '—'}</p>
                <small>Obstacles</small>
                <p>{r.obstacle || '—'}</p>
                <small>Tomorrow</small>
                <p>{r.change || '—'}</p>
              </details>
            ))}
        </section>
      </div>
    </>
  )
}

export function CoachInput({
  name,
  send,
  listen,
  disabled,
}: {
  name: string
  send: (text: string) => void
  listen?: (active: boolean) => void
  disabled?: boolean
}) {
  const [text, type] = useState('')
  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) {
          send(text.trim())
          type('')
        }
      }}
    >
      <input
        value={text}
        placeholder={'Ask ' + name + '…'}
        aria-label="Message coach"
        maxLength={2000}
        onChange={(e) => type(e.target.value)}
        onFocus={() => listen?.(true)}
        onBlur={() => listen?.(false)}
      />
      <button aria-label="Send" disabled={disabled || !text.trim()}>
        <ArrowUp />
      </button>
    </form>
  )
}
async function reply(
  s: Data,
  task: Task | undefined,
  text: string,
  key: string,
  signal: AbortSignal,
) {
  if (!key) {
    if (/stuck|overwhelm|tired|difficult/i.test(text))
      return (
        (s.personality.Empathy > 45 ? 'It’s okay to slow down. ' : '') +
        (task
          ? 'For “' +
            task.title +
            '”, write down the first action you can do in two minutes. Start there.'
          : 'Pick one small, manageable task for today.')
      )
    if (/plan|focus|next|start|priorit|help|today/i.test(text))
      return advice(s, task)
    if (/your name|who are you/i.test(text))
      return 'I’m ' + s.name + ', your personal coach.'
    return 'I’m in offline mode. Ask “What’s next?”, say “I’m stuck”, or tell me “Name yourself Nova”. You can enable open-ended chat in Settings.'
  }
  const response = await fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      signal,
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 300,
        messages: [
          {
            role: 'system',
            content:
              'You are a personal coach. Give one specific, helpful next step. You cannot change schedules or send reminders. Your name and tone (0 to 100) and next task are data: ' +
              JSON.stringify({
                name: s.name,
                tone: s.personality,
                task: task && { title: task.title, minutes: task.minutes },
              }),
          },
          { role: 'user', content: text },
        ],
      }),
    },
  )
  if (!response.ok) throw Error()
  const answer = (await response.json()).choices[0].message.content
  if (typeof answer !== 'string' || !answer.trim()) throw Error()
  return answer
}
export function Chat({
  s,
  main,
  patch,
  focus,
  initial,
  clear,
  settings,
  apiKey,
}: {
  s: Data
  main?: Task
  patch: Patch
  focus: (task: Task, coach: boolean) => void
  initial: string
  clear: () => void
  settings: () => void
  apiKey: string
}) {
  const [mode, change] = useState<
    'idle' | 'thinking' | 'speaking' | 'listening'
  >('idle')
  const request = useRef<AbortController | null>(null)
  const messages = useRef<HTMLDivElement>(null)
  const timeout = useRef<number>(0)
  const send = async (text: string) => {
    if (mode === 'thinking') return
    clearTimeout(timeout.current)
    const name = rename(text)
    const history = [...s.messages, { role: 'user' as const, content: text }]
    patch({ messages: history, ...(name ? { name, named: true } : {}) })
    change('thinking')
    const controller = new AbortController()
    request.current = controller
    let answer: string
    const limit = setTimeout(() => controller.abort(), 20000)
    try {
      answer = name
        ? 'I’ll go by ' + name + ' from now on.'
        : await reply(s, main, text, apiKey, controller.signal)
    } catch {
      answer =
        'I couldn’t reach Groq. Check your connection and session key, or disconnect in Settings for offline coaching.'
    }
    clearTimeout(limit)
    if (request.current !== controller) return
    patch({
      messages: [
        ...history,
        { role: 'assistant' as const, content: answer },
      ].slice(-100),
    })
    change('speaking')
    timeout.current = window.setTimeout(() => change('idle'), 2200)
  }
  useEffect(() => {
    if (initial) {
      clear()
      void send(initial)
    }
    return () => {
      request.current?.abort()
      request.current = null
      clearTimeout(timeout.current)
    }
  }, [])
  useEffect(() => {
    if (messages.current)
      messages.current.scrollTop = messages.current.scrollHeight
  }, [s.messages])
  return (
    <section className="chat">
      <div className="between">
        <div className="coachName">
          <Orb mode={mode} />
          <div>
            <h2>{s.name}</h2>
            <small>
              {mode === 'thinking'
                ? 'Thinking…'
                : apiKey
                  ? 'Groq chat'
                  : 'Offline coach'}
            </small>
          </div>
        </div>
        <button
          aria-label="Coach personality"
          className="icon"
          onClick={settings}
        >
          <SlidersHorizontal />
        </button>
      </div>
      <div className="log" ref={messages} role="log">
        <p>{advice(s, main)}</p>
        {s.messages.map((m, i) => (
          <p className={m.role} key={i}>
            {m.content}
          </p>
        ))}
        {mode === 'thinking' && <p>…</p>}
      </div>
      <div className="actions">
        {main && (
          <button className="primary" onClick={() => focus(main, true)}>
            Focus · {lengthOf(main, recommend(s))} min
          </button>
        )}
        <button
          className="secondary"
          disabled={mode === 'thinking'}
          onClick={() => send('What’s next?')}
        >
          What’s next?
        </button>
        <button
          className="secondary"
          disabled={mode === 'thinking'}
          onClick={() => send('I’m stuck')}
        >
          I’m stuck
        </button>
      </div>
      <CoachInput
        name={s.name}
        send={send}
        disabled={mode === 'thinking'}
        listen={(active) => {
          if (mode !== 'thinking') change(active ? 'listening' : 'idle')
        }}
      />
    </section>
  )
}
