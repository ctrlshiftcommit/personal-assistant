import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Sun,
  CalendarDays,
  Sparkles,
  ChartNoAxesColumn,
  BookOpen,
  Settings,
  SlidersHorizontal,
  Plus,
  Check,
  Play,
  ArrowRight,
  Moon,
  ChevronRight,
  Trash2,
  Leaf,
  BriefcaseBusiness,
  Heart,
  Wind,
  X,
  Clock3,
} from 'lucide-react'
import {
  advice,
  createData,
  dayKey,
  dueTask,
  finish,
  forDay,
  lengthOf,
  priority,
  promptFor,
  recommend,
  rename,
  startOf,
  timeLabel,
  type Task,
  type Data,
  type Section,
} from './model'
import { Scene, Orb } from './Scene'
import { Timeline, Insights, Memory, Chat, CoachInput } from './pages'
import { Dialog, Preferences, ReviewForm, TaskEditor } from './dialogs'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource-variable/source-serif-4/wght.css'
import './style.css'

declare global {
  interface Window {
    lumaBack?: () => boolean
  }
}
const tabs = ['Now', 'Timeline', 'Coach', 'Insights', 'Memory'] as const
type Tab = (typeof tabs)[number]
const navIcons = [Sun, CalendarDays, Sparkles, ChartNoAxesColumn, BookOpen]
const icons = {
  Health: Leaf,
  Work: BriefcaseBusiness,
  Study: BookOpen,
  Personal: Heart,
  Mindfulness: Wind,
}
const storageKey = 'luma.companion.v1'
type Popup =
  | 'Settings'
  | 'Customize home'
  | 'Coach personality'
  | 'Daily review'
  | 'Edit task'
  | 'Add task'
  | 'Clear sample plan'
  | 'Delete task'

function load() {
  try {
    const data = localStorage.getItem(storageKey)
    if (data) return { value: JSON.parse(data) as Data, error: false }
  } catch {
    return { value: createData(new Date()), error: true }
  }
  return { value: createData(new Date()), error: false }
}
function App() {
  const [initial] = useState(load)
  const [s, set] = useState<Data>(initial.value)
  const [error, storageError] = useState(initial.error)
  const [now, tick] = useState(Date.now)
  const today = dayKey(new Date(now))
  const [day, select] = useState(today)
  const [tab, setTab] = useState<Tab>('Now')
  const [popup, show] = useState<Popup>()
  const [draft, edit] = useState<Task>()
  const [key, setKey] = useState('')
  const [notice, flash] = useState('')
  const [chatSeed, seed] = useState('')
  const timer = useRef<number>(0)
  const date = tab === 'Timeline' ? day : today
  const tasks = forDay(s, date)
  const main = priority(tasks, now)
  const completed = tasks.filter((t) => t.done).length
  const pending = promptFor(s, new Date(now))
  const focused = s.tasks.find((t) => t.id === s.focus?.taskId)
  const behind = !!main && now >= startOf(main) + main.minutes * 60000
  const hour = new Date(now).getHours()
  const phase =
    hour < 5 || hour >= 21
      ? 'night'
      : hour < 12
        ? 'morning'
        : hour < 17
          ? 'afternoon'
          : 'evening'
  const patch = (changes: Partial<Data>) =>
    set((old) => ({ ...old, ...changes }))
  const tell = (message: string) => {
    flash(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => flash(''), 2500)
  }
  const go = (page: Tab) => {
    show(undefined)
    setTab(page)
    select(today)
    window.scrollTo(0, 0)
  }
  const openTask = (task?: Task) => {
    edit(task)
    show(task ? 'Edit task' : 'Add task')
  }
  const update = (task: Task) =>
    patch({
      tasks: draft
        ? s.tasks.map((t) => (t.id === task.id ? task : t))
        : [...s.tasks, task],
      snooze: { ...s.snooze, ['auto' + task.id]: 0, [task.id]: 0 },
    })
  const toggle = (task: Task) => {
    patch({
      tasks: s.tasks.map((t) =>
        t.id === task.id ? { ...t, done: !t.done } : t,
      ),
    })
    if (!task.done) {
      tell('Task complete')
      navigator.vibrate?.(20)
    }
  }
  const focus = (task: Task, coach = false) => {
    const start = Date.now(),
      style = coach ? recommend(s) : 'Full session'
    const end = start + lengthOf(task, style) * 60000
    tick(start)
    patch({ focus: { taskId: task.id, start, end, style, checked: false } })
  }
  useEffect(() => {
    if (initial.error) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(s))
      storageError(false)
    } catch {
      storageError(true)
    }
  }, [s, initial])
  useEffect(() => {
    const refresh = () => tick(Date.now())
    const id = setInterval(refresh, s.focus ? 500 : 10000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [!!s.focus])
  useEffect(() => {
    if (popup || tab !== 'Now') return
    const due = dueTask(s, new Date(now))
    if (due)
      patch({
        focus: {
          taskId: due.id,
          start: now,
          end: startOf(due) + due.minutes * 60000,
          style: 'Full session',
          checked: false,
        },
      })
  }, [s, popup, tab, now])

  useEffect(() => {
    window.lumaBack = () => {
      if (popup) {
        ;(document.activeElement as HTMLElement)?.blur()
        show(undefined)
      } else if (s.focus) set(finish(s, false))
      else if (tab !== 'Now') go('Now')
      else return false
      return true
    }
    return () => {
      delete window.lumaBack
    }
  })
  if (s.focus && focused) {
    const f = s.focus,
      remaining = Math.max(0, Math.ceil((f.end - now) / 1000))
    const halfway =
      s.proactive && !f.checked && now >= (f.end + f.start) / 2 && remaining > 0
    const close = (success: boolean) => {
      set(finish(s, success))
      tell(success ? 'Task complete' : 'Session ended · task kept in plan')
    }
    return (
      <main className="focus">
        <button
          aria-label="Exit focus"
          className="icon exit"
          onClick={() => close(false)}
        >
          <X />
        </button>
        <h1>{focused.title}</h1>
        <div role="timer">
          {String(Math.floor(remaining / 60)).padStart(2, '0')}:
          {String(remaining % 60).padStart(2, '0')}
        </div>
        {halfway ? (
          <div className="checkin">
            <p>{s.name} · Halfway there. How’s it going?</p>
            <button
              className="primary"
              onClick={() => patch({ focus: { ...f, checked: true } })}
            >
              On track
            </button>
            <button
              onClick={() => {
                close(false)
                seed('I’m stuck on ' + focused.title)
                go('Coach')
              }}
            >
              I’m stuck
            </button>
          </div>
        ) : (
          <>
            <button className="primary" onClick={() => close(true)}>
              <Check />
              Complete task
            </button>
            {!remaining && (
              <button onClick={() => close(false)}>Keep unfinished</button>
            )}
          </>
        )}
      </main>
    )
  }
  const dismiss = () =>
    pending &&
    patch({ snooze: { ...s.snooze, [pending.key]: Number.MAX_SAFE_INTEGER } })
  const plan = (
    <section className="plan">
      <div className="between sectionHead">
        <h2>
          {tab === 'Now'
            ? 'Today’s plan'
            : date === today
              ? 'Today'
              : new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
        </h2>
        <button className="primary add" onClick={() => openTask()}>
          <Plus size={17} />
          Add task
        </button>
      </div>
      {!tasks.length && (
        <div className="empty">
          <CalendarDays />
          <h3>No tasks planned</h3>Choose a time for your first priority.
        </div>
      )}
      {tasks.map((t) => (
        <div
          className={
            'row ' +
            (t.done ? 'done ' : '') +
            (main === t && date === today ? 'current' : '')
          }
          key={t.id}
        >
          <button
            aria-label={(t.done ? 'Reopen ' : 'Complete ') + t.title}
            className="check"
            onClick={() => toggle(t)}
          >
            {t.done && <Check size={15} strokeWidth={3} />}
          </button>
          <button className="task" onClick={() => openTask(t)}>
            <span className={'symbol ' + t.category}>
              {(() => {
                const Icon = icons[t.category]
                return <Icon />
              })()}
            </span>
            <span className="taskInfo">
              <strong>{t.title}</strong>
              <small>
                {timeLabel(t.time)} <i /> {t.minutes} min
              </small>
            </span>
          </button>
          {t.done || date !== today ? (
            <button
              className="icon"
              aria-label={'Edit ' + t.title}
              onClick={() => openTask(t)}
            >
              <ChevronRight />
            </button>
          ) : (
            <button
              aria-label={'Focus on ' + t.title}
              className={'play ' + (main === t ? 'active' : '')}
              onClick={() => focus(t)}
            >
              <Play fill="currentColor" size={14} />
              {main === t && <span>Focus</span>}
            </button>
          )}
        </div>
      ))}
      {tasks.some((t) => t.sample) && (
        <button className="sample" onClick={() => show('Clear sample plan')}>
          <Trash2 size={14} />
          Clear sample tasks
        </button>
      )}
      {tab === 'Timeline' && date <= today && (
        <button className="secondary" onClick={() => show('Daily review')}>
          <Moon />
          Daily review
        </button>
      )}
    </section>
  )

  const ask = (text: string) => {
    seed(text)
    go('Coach')
  }
  const coach = (
    <section className={s.named ? 'coachCard' : 'coachCard intro'}>
      <div className="between">
        <button className="coachName" onClick={() => go('Coach')}>
          <Orb />
          <h2>{s.name}</h2>
        </button>
        <button
          aria-label="Coach personality"
          className="icon"
          onClick={() => show('Coach personality')}
        >
          <SlidersHorizontal />
        </button>
      </div>
      {!s.named ? (
        <Naming
          save={(name) => {
            patch({ name, named: true })
            tell('Your coach is ' + name)
          }}
        />
      ) : (
        <>
          <p>
            {main
              ? advice(s, main, behind)
              : tasks.length
                ? 'That’s everything on your plan. Take a moment to look back on today.'
                : advice(s)}
          </p>
          {main && (
            <button className="link" onClick={() => focus(main, true)}>
              <Play size={14} fill="currentColor" />
              Start {lengthOf(main, recommend(s))} min
            </button>
          )}
          <CoachInput name={s.name} send={ask} />
        </>
      )}
    </section>
  )
  const review = (
    <button className="review" onClick={() => show('Daily review')}>
      <span className="symbol">
        <Moon />
      </span>
      <div>
        <strong>Daily review</strong>
        <small>
          {s.reviews[today]
            ? 'Revisit your reflection'
            : 'Reflect and plan tomorrow'}
        </small>
      </div>
      <ChevronRight />
    </button>
  )
  const cards: Record<Section, React.ReactNode> = {
    Coach: coach,
    Plan: plan,
    'Daily review': review,
  }
  const visible = s.layout.filter((n) => !s.hidden.includes(n))
  const primary = visible[0],
    others = visible.slice(1)
  return (
    <>
      {tab === 'Now' && <Scene phase={phase} />}
      <header>
        <button className="brand" onClick={() => go('Now')}>
          <svg viewBox="0 0 44 44" width="37" height="37" aria-hidden>
            <g fill="currentColor">
              {Array.from({ length: 12 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="22"
                  cy="11"
                  rx="2.3"
                  ry="9.5"
                  transform={'rotate(' + i * 30 + ' 22 22)'}
                />
              ))}
            </g>
          </svg>
          Luma
        </button>
        <nav>
          {tabs.map((t, i) => {
            const Icon = navIcons[i]
            return (
              <button
                key={t}
                aria-current={tab === t ? 'page' : undefined}
                onClick={() => go(t)}
              >
                <Icon />
                {t}
              </button>
            )
          })}
        </nav>
        <div className="tools">
          {tab === 'Now' && (
            <button
              className="icon"
              aria-label="Customize home"
              onClick={() => show('Customize home')}
            >
              <SlidersHorizontal />
            </button>
          )}
          <button
            className="icon"
            aria-label="Settings"
            onClick={() => show('Settings')}
          >
            <Settings />
          </button>
        </div>
      </header>
      {error && (
        <p role="alert">
          Storage unavailable. Changes in this session may be lost.
        </p>
      )}
      <main className={tab === 'Now' ? 'home' : 'subpage'} key={tab}>
        {tab === 'Now' && (
          <>
            <div className="hero">
              <button className="date" onClick={() => go('Timeline')}>
                {new Date(now).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </button>
              <h1>
                Good{' '}
                {phase === 'night' ? (hour < 5 ? 'morning' : 'evening') : phase}
                {s.user ? ', ' + s.user : ''}.
              </h1>
              <div className="progress">
                <span>
                  <span
                    style={{
                      width: (completed / (tasks.length || 1)) * 100 + '%',
                    }}
                  />
                </span>
                {tasks.length
                  ? completed + ' of ' + tasks.length + ' tasks complete'
                  : 'Your day is open'}
              </div>
            </div>
            {pending && (
              <div className="nudge">
                <Clock3 />
                <span>
                  <strong>{pending.label}</strong>{' '}
                  {pending.task?.title ?? ' · Ready to reflect?'}
                </span>
                <button
                  className="link"
                  onClick={() =>
                    pending.task
                      ? focus(pending.task, true)
                      : show('Daily review')
                  }
                >
                  {pending.task ? 'Start' : 'Review'}
                  <ArrowRight />
                </button>
                <button className="icon" aria-label="Dismiss" onClick={dismiss}>
                  <X />
                </button>
              </div>
            )}
            <div className={'columns ' + (!others.length ? 'single' : '')}>
              {cards[primary]}
              {!!others.length && (
                <aside>
                  {others.map((n) => (
                    <div
                      key={n}
                      className={
                        !s.named && n === 'Coach' ? 'welcome' : undefined
                      }
                    >
                      {cards[n]}
                    </div>
                  ))}
                </aside>
              )}
            </div>
          </>
        )}
        {tab === 'Timeline' && (
          <Timeline {...{ s, day, select, today }}>{plan}</Timeline>
        )}
        {tab === 'Insights' && <Insights {...{ s, today }} />}
        {tab === 'Memory' && <Memory {...{ s, today, patch }} />}
        {tab === 'Coach' && (
          <Chat
            {...{ s, patch, main, focus }}
            apiKey={key}
            initial={chatSeed}
            clear={() => seed('')}
            settings={() => show('Coach personality')}
          />
        )}
      </main>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {popup && (
        <Dialog title={popup} close={() => show(undefined)}>
          {(popup === 'Settings' ||
            popup === 'Customize home' ||
            popup === 'Coach personality') && (
            <Preferences
              {...{ s, patch, setKey }}
              apiKey={key}
              page={popup}
              show={show}
            />
          )}
          {(popup === 'Add task' || popup === 'Edit task') && (
            <TaskEditor
              {...{ draft, date }}
              remove={() => show('Delete task')}
              save={(t) => {
                update(t)
                show(undefined)
                if (tab === 'Timeline') select(t.day)
                tell('Task saved')
              }}
            />
          )}
          {popup === 'Daily review' && (
            <ReviewForm
              s={s}
              date={date}
              save={(data) => {
                set(data)
                show(undefined)
                tell('Review saved')
              }}
            />
          )}
          {(popup === 'Delete task' || popup === 'Clear sample plan') && (
            <>
              <p>
                {popup === 'Delete task'
                  ? 'Remove “' + draft?.title + '” from your plan?'
                  : 'Remove the example tasks from all days? Your own tasks will stay.'}
              </p>
              <button
                className="danger"
                onClick={() => {
                  patch({
                    tasks: s.tasks.filter((t) =>
                      popup === 'Delete task' ? t.id !== draft?.id : !t.sample,
                    ),
                  })
                  show(undefined)
                }}
              >
                Remove
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
function Naming({ save }: { save: (name: string) => void }) {
  const [value, change] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(rename(value) || value.trim().slice(0, 24) || 'Luma')
      }}
    >
      <p>Hi, I’m your personal coach. What would you like to call me?</p>
      <div className="composer">
        <input
          aria-label="Coach name"
          maxLength={40}
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder="Name your coach"
        />
        <button aria-label="Save coach name">
          <ArrowRight />
        </button>
      </div>
      <button className="link" type="button" onClick={() => save('Luma')}>
        Keep Luma
      </button>
    </form>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
