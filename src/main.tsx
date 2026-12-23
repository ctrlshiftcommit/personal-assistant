import { Setup } from './Setup'
import { route } from './intelligence'
import { stored, remember } from './transport'
import { Mark, Menu, VoiceMark, ChevronLeft } from './icons'
import { Chat, Studio, Models } from './Chat'
import { Planner, Goals } from './Planner'
import { Library, Capture } from './Memory'
import { Analytics } from './Analytics'
import { Links, Appearance, Rules, Privacy } from './Controls'
import { PhoneTools } from './Phone'
import { native } from './native'
import { entry } from './records'
import { delay, reminders, runRules, triggersFor } from './actions'
import {
  migrate,
  type Panel,
  type Kind,
  type RecordItem,
  type Automation,
} from './schema'

import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Search,
  ListFilter,
  Sun,
  CalendarDays,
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
} from './icons'
import {
  blocked,
  shift,
  breakMinutes,
  createData,
  dayKey,
  dueTask,
  finish,
  forDay,
  lengthOf,
  priority,
  promptFor,
  recommend,
  startOf,
  timeLabel,
  type Task,
  type Data,
  type Section,
} from './model'
import { Scene, Orb } from './Scene'
import { Timeline, CoachInput } from './pages'
import { Dialog, Preferences, ReviewForm, TaskEditor } from './dialogs'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource-variable/source-serif-4/wght.css'
import './style.css'
import './extra.css'
import './design.css'

declare global {
  interface Window {
    lumaBack?: () => boolean
  }
}
const tabs = ['Now', 'Timeline', 'Coach', 'Insights', 'Memory'] as const
type Tab = (typeof tabs)[number]
const navIcons = [Sun, CalendarDays, VoiceMark, ChartNoAxesColumn, BookOpen]
const icons = {
  Health: Leaf,
  Work: BriefcaseBusiness,
  Study: BookOpen,
  Personal: Heart,
  Mindfulness: Wind,
}
const storageKey = 'luma.companion.v1'
type Popup =
  | Panel
  | 'Menu'
  | 'Profile & focus'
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
    if (data) return { value: migrate(JSON.parse(data)), error: false }
  } catch {
    return { value: createData(new Date()), error: true }
  }
  return { value: { ...createData(new Date()), tasks: [] }, error: false }
}
function App() {
  const [initial] = useState(load)
  const [s, set] = useState<Data>(initial.value)
  const [error, storageError] = useState(initial.error)
  const [rest, pause] = useState(0)
  const [offer, suggest] = useState(false)
  const [now, tick] = useState(Date.now)
  const today = dayKey(new Date(now))
  const [day, select] = useState(today)
  const [tab, setTab] = useState<Tab>('Now')
  const [popup, show] = useState<Popup>()
  const [draft, edit] = useState<Task>()
  const [record, pick] = useState<RecordItem>()
  const [preset, kind] = useState<Kind>()
  const [sharedText, share] = useState('')
  const past = useRef<{ s: Data; label: string }[]>([])
  const before = useRef(s)
  const [key, setKey] = useState(() =>
    s.setupComplete ? stored(s.prefs.provider, route(s.prefs).url) : '',
  )
  const [fromSettings, backToSettings] = useState(false)
  const modal = (p?: Popup) => {
    backToSettings(false)
    show(p)
  }
  const settingsPage = (p: Popup) => {
    backToSettings(true)
    show(p)
  }
  const dismissModal = () => modal(fromSettings ? 'Settings' : undefined)

  const [notice, flash] = useState('')
  const [chatSeed, seed] = useState('')
  const timer = useRef<number>(0)
  const date = tab === 'Timeline' ? day : today
  const tasks = forDay(s, date)
  const main = priority(
    tasks.filter((t) => !blocked(t, s.tasks)),
    now,
  )
  const todayTask =
    tab === 'Timeline'
      ? priority(
          forDay(s, today).filter((t) => !blocked(t, s.tasks)),
          now,
        )
      : main
  const completed = tasks.filter((t) => t.done).length
  const check = promptFor(s, new Date(now))
  const pending =
    check?.task && startOf(check.task) + delay(s, now) > now ? undefined : check
  const alerts = reminders(s, new Date(now))
  const shared = { s, patch: (p: Partial<Data>) => patch(p), today }
  const closePanel = () => show(undefined)
  const capture = (k?: Kind, e?: RecordItem, text = '') => {
    kind(k)
    pick(e)
    share(text)
    show('Capture')
  }
  const focused = s.tasks.find((t) => t.id === s.focus?.taskId)

  const hour = new Date(now).getHours()
  const setup = !s.setupComplete && !focused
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
    modal()
    flash('')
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
    if (!task.done && blocked(task, s.tasks))
      return tell('Finish the prerequisite first')
    patch({
      tasks: s.tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              done: !t.done,
              completedAt: t.done ? undefined : Date.now(),
            }
          : t,
      ),
    })
    if (!task.done) {
      tell('Task complete')
      navigator.vibrate?.(20)
    }
  }
  const focus = (task: Task, coach = false) => {
    if (blocked(task, s.tasks)) return tell('Finish the prerequisite first')
    suggest(false)
    const start = Date.now(),
      style = coach ? recommend(s) : 'Full session'
    const end = start + lengthOf(task, style) * 60000
    tick(start)
    patch({ focus: { taskId: task.id, start, end, style, checked: false } })
  }
  const run = (events: (Automation['trigger'] | undefined)[] = [undefined]) => {
    let next = s
    const notices: string[] = []
    for (const event of events) {
      const result = runRules(next, new Date(), event)
      if (result.changes) next = { ...next, ...result.changes }
      notices.push(...result.messages)
    }
    if (next !== s)
      patch({
        entries: next.entries,
        tasks: next.tasks,
        automations: next.automations,
      })
    if (notices.length) tell(notices.join(' · '))
  }
  useEffect(() => {
    const previous = before.current
    before.current = s
    if (previous === s || !previous.setupComplete) return
    const changed = (Object.keys(s) as (keyof Data)[]).filter(
      (k) => s[k] !== previous[k],
    )
    if (!previous.focus && !s.focus && changed.length)
      past.current = [
        { s: previous, label: changed.join(', ') },
        ...past.current,
      ].slice(0, 20)
    run(triggersFor(previous, s))
  }, [s])
  useEffect(() => {
    if (!s.focus && s.setupComplete) run()
  }, [Math.floor(now / 60000), s.automations])
  useEffect(() => {
    const root = document.documentElement,
      p = s.prefs
    root.dataset.theme = p.theme
    root.style.setProperty('--textSize', String(p.size / 100))
    root.style.setProperty('--weight', String(p.weight))
    root.style.setProperty('--tracking', p.spacing + 'px')
    root.style.setProperty('--density', String(p.density / 100))
    root.style.setProperty('--orbHue', p.orb + 'deg')
    root.style.setProperty('--customBg', p.background)
    root.style.setProperty('--customAccent', p.accent)
    root.style.fontFamily =
      (
        {
          Serif: 'var(--serif)',
          System: 'system-ui',
          Mono: 'monospace',
        } as Record<string, string>
      )[p.font] || '"DM Sans Variable", sans-serif'
  }, [s.prefs])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k' &&
        !s.focus &&
        s.setupComplete
      ) {
        e.preventDefault()
        show('Commands')
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [s.focus, s.setupComplete])
  useEffect(() => {
    const activeTasks = forDay(s, today).filter((t) => !t.sample)
    const current =
      focused ||
      priority(
        activeTasks.filter((t) => !blocked(t, s.tasks)),
        now,
      )
    native('sync', {
      phone: s.phone,
      title: current?.title || 'No pending task',
      end: s.focus?.end || 0,
      done: activeTasks.filter((t) => t.done).map((t) => t.title),
      total: activeTasks.length,
      day: today,
      proactive: s.proactive,
    })
  }, [s, today, Math.floor(now / 60000)])
  useEffect(() => {
    window.lumaDevice = (event) => {
      const { kind: k, text } = event
      window.dispatchEvent(new CustomEvent('device', { detail: event }))
      if (k === 'notice') tell(text)
      if (k === 'pause') patch({ proactive: !s.proactive })
      if (['Charging', 'Bluetooth', 'Arrival'].includes(k))
        run([k as Automation['trigger']])
      if (s.focus) return
      if (k === 'focus') {
        const t = priority(
          forDay(s, today).filter((x) => !x.sample && !blocked(x, s.tasks)),
          now,
        )
        if (t) focus(t, true)
        else tell('No pending tasks')
      }
      if (k === 'capture') capture(undefined, undefined, text)
      if (k === 'review') show('Daily review')
      if (k === 'voice') {
        seed('@voice')
        go('Coach')
      }
      if (k === 'image') capture('Document', undefined, text)
    }
    if (!setup) native('ready')
  })
  const gesture = useRef({ x: 0, y: 0, at: 0 })
  const pointer = (e: React.TouchEvent) => {
    gesture.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      at: Date.now(),
    }
  }
  const swipe = (e: React.TouchEvent, t?: Task) => {
    const dx = e.changedTouches[0].clientX - gesture.current.x
    if (Math.abs(e.changedTouches[0].clientY - gesture.current.y) > 35) return
    if (t && dx > 65) {
      e.preventDefault()
      e.stopPropagation()
      toggle(t)
    } else if (
      t &&
      Date.now() - gesture.current.at > 550 &&
      Math.abs(dx) < 10
    ) {
      e.preventDefault()
      openTask(t)
    } else if (!t && Math.abs(dx) > 70 && tab === 'Timeline')
      select(shift(day, dx > 0 ? -1 : 1))
  }
  useEffect(() => {
    if (initial.error && error) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(s))
      storageError(false)
    } catch {
      storageError(true)
    }
  }, [s, initial])
  useEffect(() => {
    const refresh = () => tick(Date.now())
    const id = setInterval(refresh, s.focus || rest ? 500 : 10000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [!!s.focus, rest])
  useEffect(() => {
    if (setup || popup || tab !== 'Now' || rest || offer) return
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
  }, [s, popup, tab, now, rest, offer])

  useEffect(() => {
    if (setup) return
    window.lumaBack = () => {
      if (rest) {
        pause(0)
      } else if (popup) {
        ;(document.activeElement as HTMLElement)?.blur()
        dismissModal()
      } else if (s.focus) set(finish(s, false))
      else if (tab !== 'Now') go('Now')
      else return false
      return true
    }
    return () => {
      delete window.lumaBack
    }
  })
  if (setup)
    return (
      <Setup
        s={s}
        done={(data, credential) => {
          set(data)
          setKey(credential)
          go(credential ? 'Coach' : 'Now')
        }}
      />
    )
  if (rest) {
    const left = Math.max(0, Math.ceil((rest - now) / 1000))
    return (
      <main className="focus">
        <h1>{left ? 'Take a break' : 'Ready when you are'}</h1>
        <div role="timer">
          {String(Math.floor(left / 60)).padStart(2, '0')}:
          {String(left % 60).padStart(2, '0')}
        </div>
        <button className="primary" onClick={() => pause(0)}>
          Back to my plan
        </button>
      </main>
    )
  }
  if (s.focus && focused) {
    const f = s.focus,
      remaining = Math.max(0, Math.ceil((f.end - now) / 1000))
    const halfway =
      s.proactive && !f.checked && now >= (f.end + f.start) / 2 && remaining > 0
    const close = (success: boolean) => {
      set(finish(s, success))
      suggest(success && !focused.sample && s.adaptive)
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
                patch({
                  entries: [
                    entry('Delay', focused.title, today, 'Stuck'),
                    ...s.entries,
                  ],
                })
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
    patch({
      dismissals: [...s.dismissals, Date.now()].slice(-50),
      snooze: { ...s.snooze, [pending.key]: Number.MAX_SAFE_INTEGER },
    })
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
        <div className="inline">
          <button
            className="icon"
            aria-label="Planner"
            onClick={() => show('Planner')}
          >
            <ListFilter />
          </button>
          <button className="primary add" onClick={() => openTask()}>
            <Plus size={17} />
            Add task
          </button>
        </div>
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
          onTouchStart={pointer}
          onTouchEnd={(e) => swipe(e, t)}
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
                {blocked(t, s.tasks)
                  ? ' · Waiting'
                  : t.steps?.length
                    ? ' · ' +
                      t.steps.filter((x) => x.done).length +
                      '/' +
                      t.steps.length
                    : ''}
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
  const jump = (d: string) => {
    go('Timeline')
    select(d)
  }
  const actions: Record<string, () => void> = {
    'Toggle check-ins': () => {
      patch({ proactive: !s.proactive })
      closePanel()
    },
    'Toggle adaptive coaching': () => {
      patch({ adaptive: !s.adaptive })
      closePanel()
    },
    'Toggle automatic focus': () => {
      patch({ autoFocus: !s.autoFocus })
      closePanel()
    },
    Tomorrow: () => jump(shift(today, 1)),
    Yesterday: () => jump(shift(today, -1)),
    'Log a delay': () => capture('Delay'),
    'Log a meal': () => capture('Meal'),
    'Create experiment': () => capture('Experiment'),
    'Remember person': () => capture('Person'),
    'Add birthday': () => capture('Birthday'),
    'Add event': () => capture('Event'),
    ...Object.fromEntries(tabs.map((name) => [name, () => go(name)])),
    'Add task': () => openTask(),
    'Daily review': () => show('Daily review'),
    Settings: () => show('Settings'),
    'Customize home': () => show('Customize home'),
    'Coach personality': () => show('Coach personality'),
    'Voice chat': () => ask('@voice'),
    'Quick capture': () => capture(),
    'Log water': () => capture('Water'),
    'Write journal': () => capture('Journal'),
    'Log expense': () => capture('Expense'),
    Shopping: () => capture('Shopping'),
    'Scan document': () => capture('Document'),
    ...Object.fromEntries(
      tasks.flatMap((t) => [
        ['Edit ' + t.title, () => openTask(t)],
        [
          t.done ? 'Reopen ' + t.title : 'Complete ' + t.title,
          () => {
            closePanel()
            toggle(t)
          },
        ],
        ...(!t.done
          ? [
              [
                'Focus · ' + t.title,
                () => {
                  closePanel()
                  focus(t)
                },
              ],
            ]
          : []),
      ]),
    ),
  }
  const open = (p: Panel) => (p === 'Capture' ? capture() : show(p))
  const coach = (
    <section className="coachCard">
      <div className="between">
        <button className="coachName" onClick={() => go('Coach')}>
          <Orb />
          <div>
            <h2>{s.name}</h2>
            <small>
              {key
                ? s.prefs.provider + ' · ' + route(s.prefs).model
                : 'Planner only'}
            </small>
          </div>
        </button>
        <button
          aria-label="Coach personality"
          className="icon"
          onClick={() => show('Coach personality')}
        >
          <SlidersHorizontal />
        </button>
      </div>
      {key ? (
        <CoachInput name={s.name} send={ask} />
      ) : (
        <button className="link" onClick={() => show('Models & usage')}>
          Connect AI <ArrowRight size={18} />
        </button>
      )}
      {main && (
        <button className="link next" onClick={() => focus(main, true)}>
          <Play size={14} fill="currentColor" /> Start{' '}
          {lengthOf(main, recommend(s))} min · {main.title}
        </button>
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
  const menu = (
    <nav aria-label="Workspace">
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
  )
  const page = (
    <>
      <header>
        <div className="inline">
          <button
            aria-label="Open menu"
            className="icon menuToggle"
            onClick={() => modal('Menu')}
          >
            <Menu />
          </button>
          <button className="brand" onClick={() => go('Now')}>
            <Mark />
            Luma
          </button>
        </div>
        <div className="tools">
          <button
            className="icon"
            aria-label="Commands"
            onClick={() => show('Commands')}
          >
            <Search />
          </button>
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
      <main
        className={tab === 'Now' ? 'home' : 'subpage'}
        key={tab}
        onTouchStart={pointer}
        onTouchEnd={(e) => swipe(e)}
      >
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
            {offer && (
              <div className="nudge">
                <Clock3 />
                <span>Reset after focus</span>
                <button
                  className="link"
                  onClick={() => {
                    pause(Date.now() + breakMinutes(s) * 60000)
                    suggest(false)
                  }}
                >
                  Take {breakMinutes(s)} min
                </button>
                <button
                  className="icon"
                  aria-label="Skip break"
                  onClick={() => suggest(false)}
                >
                  <X />
                </button>
              </div>
            )}
            {alerts.slice(0, 2).map((item) => (
              <div className="nudge" key={item.id}>
                <Clock3 />
                <span>{item.text}</span>
                <button
                  className="link"
                  onClick={() => {
                    if (['week', 'reset', 'debt'].includes(item.id))
                      show('Planner')
                    else if (item.id === 'queue') show('Models & usage')
                    else if (item.id === 'meal' || item.id.startsWith('water'))
                      capture(item.id === 'meal' ? 'Meal' : 'Water')
                    else
                      capture(
                        undefined,
                        s.entries.find((e) => e.id === item.id),
                      )
                  }}
                >
                  Open
                </button>
                <button
                  className="icon"
                  aria-label="Dismiss reminder"
                  onClick={() =>
                    patch({ snooze: { ...s.snooze, [today + item.id]: 1 } })
                  }
                >
                  <X />
                </button>
              </div>
            ))}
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
                {pending.label === 'Running behind' && (
                  <button className="link" onClick={() => show('Planner')}>
                    Replan
                  </button>
                )}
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
                    <div key={n}>{cards[n]}</div>
                  ))}
                </aside>
              )}
            </div>
          </>
        )}
        {tab === 'Timeline' && (
          <Timeline {...{ s, day, select, today }}>{plan}</Timeline>
        )}
        {tab === 'Insights' && (
          <Analytics {...shared} apiKey={key} capture={capture} select={jump} />
        )}
        {tab === 'Memory' && (
          <Library
            {...shared}
            capture={capture}
            reflect={(text) => {
              if (
                confirm(
                  'Use this entry in the current coach chat? A connected provider will receive the text.',
                )
              )
                ask(text)
            }}
          />
        )}
        {tab === 'Coach' && (
          <Chat
            {...{ s, patch, main, focus, open }}
            apiKey={key}
            initial={chatSeed}
            clear={() => seed('')}
            settings={() => show('Coach personality')}
          />
        )}
      </main>
    </>
  )
  return (
    <>
      {tab !== 'Now' ? (
        page
      ) : s.prefs.sky === 'Weather' ? (
        <Scene phase={phase} p={s.prefs}>
          {page}
        </Scene>
      ) : (
        <div className="fixedHome">{page}</div>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {popup && (
        <Dialog
          key={popup}
          title={popup}
          close={() => modal()}
          back={
            fromSettings ? (
              <button
                className="icon"
                aria-label="Back to settings"
                onClick={dismissModal}
              >
                <ChevronLeft />
              </button>
            ) : null
          }
        >
          {popup === 'Menu' && (
            <div className="drawer">
              {menu}
              <div className="drawerActions">
                <button onClick={() => open('Capture')}>
                  <Plus />
                  Quick capture
                </button>
                <button onClick={() => open('Planner')}>
                  <ListFilter />
                  Planner
                </button>
                <button onClick={() => open('Goals')}>
                  <Check />
                  Goals
                </button>
                <button onClick={() => open('Models & usage')}>
                  <VoiceMark />
                  {key
                    ? s.prefs.provider + ' · ' + route(s.prefs).model
                    : 'Connect AI'}
                </button>
                <button onClick={() => modal('Settings')}>
                  <Settings />
                  Settings
                </button>
              </div>
            </div>
          )}
          {popup === 'Commands' && (
            <Links shared={shared} open={open} actions={actions} />
          )}
          {popup === 'Settings' && (
            <Links
              settings
              shared={shared}
              open={settingsPage}
              status={
                key
                  ? s.prefs.provider + ' · ' + route(s.prefs).model
                  : 'No model connected'
              }
              actions={{
                'Coach personality': () => settingsPage('Coach personality'),
                'Customize home': () => settingsPage('Customize home'),
                'Profile & focus': () => settingsPage('Profile & focus'),
              }}
            />
          )}
          {popup === 'Capture' && (
            <Capture
              {...shared}
              key={record?.id || sharedText}
              original={record}
              kind={preset}
              initial={sharedText}
              close={closePanel}
            />
          )}
          {popup === 'Goals' && <Goals {...shared} />}
          {popup === 'Planner' && (
            <Planner
              {...shared}
              today={date}
              edit={openTask}
              close={closePanel}
            />
          )}
          {popup === 'Appearance' && <Appearance {...shared} />}
          {popup === 'Coach studio' && (
            <Studio {...shared} main={todayTask} apiKey={key} />
          )}
          {popup === 'Models & usage' && (
            <Models {...shared} apiKey={key} setKey={setKey} retry={ask} />
          )}
          {popup === 'Rules & automations' && <Rules {...shared} />}
          {popup === 'Phone tools' && <PhoneTools {...shared} />}
          {popup === 'Privacy & backups' && (
            <Privacy
              {...shared}
              restore={(data) => {
                const restored = {
                  ...data,
                  setupComplete: true,
                  named: true,
                  phone: {
                    ...data.phone,
                    track: false,
                    overlay: false,
                    intent: false,
                    notifications: false,
                    ongoing: false,
                    charging: false,
                    bluetooth: false,
                    location: false,
                    hardware: false,
                  },
                  prefs: {
                    ...data.prefs,
                    provider: ['Custom', 'Ollama'].includes(data.prefs.provider)
                      ? 'Groq'
                      : data.prefs.provider,
                    weather:
                      data.prefs.weather === 'Live'
                        ? 'Clear'
                        : data.prefs.weather,
                  },
                }
                localStorage.setItem(storageKey, JSON.stringify(restored))
                remember('', '', '')
                setKey('')
                storageError(false)
                set(restored)
                go('Now')
              }}
            />
          )}
          {popup === 'History' && (
            <div className="fields">
              <small>
                Restore the state before a change. The newest 20 changes are
                held in memory this session.
              </small>
              {past.current.map((item, i) => (
                <button
                  className="between"
                  key={i}
                  onClick={() => {
                    if (confirm('Undo this and all newer changes?')) {
                      before.current = item.s
                      past.current = past.current.slice(i + 1)
                      if (
                        s.prefs.provider !== item.s.prefs.provider ||
                        route(s.prefs).url !== route(item.s.prefs).url ||
                        route(s.prefs).model !== route(item.s.prefs).model
                      ) {
                        remember('', '', '')
                        setKey('')
                      }
                      set(item.s)
                      go('Now')
                    }
                  }}
                >
                  {item.label}
                  <span>Undo</span>
                </button>
              ))}
            </div>
          )}
          {(popup === 'Profile & focus' ||
            popup === 'Customize home' ||
            popup === 'Coach personality') && (
            <Preferences
              {...{ s, patch }}
              main={todayTask}
              apiKey={key}
              page={popup}
            />
          )}
          {(popup === 'Add task' || popup === 'Edit task') && (
            <TaskEditor
              {...{ draft, date, s, patch }}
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
createRoot(document.getElementById('root')!).render(<App />)
