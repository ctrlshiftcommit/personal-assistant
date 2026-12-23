import { useState } from 'react'
import { ChevronRight, X } from './icons'
import { native } from './native'
import { encrypt, decrypt } from './backup'
import { newRule } from './actions'
import { options, route } from './intelligence'
import {
  defaults,
  panels,
  triggers,
  type Shared,
  type Open,
  type Automation,
  type Prefs,
  type Panel,
} from './schema'
import { index, search } from './records'
import type { Data } from './model'
const keywords: Record<Panel, string> = {
  Commands: 'palette shortcut',
  Capture:
    'quick thought mood water sleep meal journal birthday expense receipt scan OCR notes shopping',
  Planner:
    'priority matrix templates weekly review reschedule essentials time energy capacity peak',
  Goals: 'milestone forecast long term',
  Appearance:
    'color theme fonts typography background spacing weight weather location size density',
  'Coach studio':
    'voice mode directness speech instructions prompt orb disagreement challenge',
  'Models & usage':
    'API provider Groq Gemini Ollama OpenRouter key cost token offline requests queue routing',
  'Rules & automations':
    'water meal reminders time debt rules triggers currency',
  'Privacy & backups': 'restore export password encrypted data privacy',
  'Phone tools':
    'Android screen usage widget permissions bluetooth apps notification lock biometric fingerprint charging overlays location',
  History: 'undo changes',
}
export function Links({
  open,
  actions = {},
  shared,
  settings = false,
  status,
}: {
  open: Open
  actions?: Record<string, () => void>
  shared: Shared
  settings?: boolean
  status?: string
}) {
  const [q, type] = useState('')
  const all = Object.fromEntries(
    panels
      .filter(
        (k) =>
          k !== 'Commands' &&
          (!settings || !['Capture', 'Planner', 'Goals'].includes(k)),
      )
      .map((k) => [k, () => open(k)]),
  )
  const extra: Record<string, string> = {
    'Coach personality':
      'name firmness empathy humor directness detail identity',
    'Customize home': 'order hide sections',
    'Profile & focus':
      'first name adaptive proactive OLED focus automatic check-ins coaching',
  }
  const found = Object.entries({ ...actions, ...all }).filter(([name]) =>
    (name + ' ' + (keywords[name as Panel] || extra[name] || ''))
      .toLowerCase()
      .includes(q.toLowerCase()),
  )
  const matches =
    q && !settings ? search(index(shared.s), q, shared.today).slice(0, 8) : []
  return (
    <div className="links">
      <input
        autoFocus={!settings}
        type="search"
        value={q}
        placeholder={settings ? 'Find a setting…' : 'Find an action or memory…'}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') found[0]?.[1]()
        }}
      />
      {settings
        ? [
            [
              'Assistant',
              'Models & usage',
              'Coach personality',
              'Coach studio',
            ],
            [
              'Workspace',
              'Profile & focus',
              'Appearance',
              'Customize home',
              'Rules & automations',
            ],
            ['Device & data', 'Phone tools', 'Privacy & backups', 'History'],
          ].map(([title, ...names]) => {
            const rows = names.flatMap((name) =>
              found.filter(([n]) => n === name),
            )
            return rows.length ? (
              <section className="settingsGroup" key={title}>
                <h3>{title}</h3>
                {rows.map(([name, action]) => (
                  <button key={name} className="between" onClick={action}>
                    <span>
                      {name}
                      <small>
                        {name === 'Models & usage'
                          ? status
                          : name === 'Coach personality'
                            ? shared.s.name
                            : name === 'Coach studio'
                              ? shared.s.prefs.mode + ' · Prompt & voice'
                              : name === 'Appearance'
                                ? shared.s.prefs.theme
                                : null}
                      </small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </section>
            ) : null
          })
        : found.map(([name, action]) => (
            <button key={name} className="between" onClick={action}>
              {name}
              <ChevronRight size={16} />
            </button>
          ))}
      {matches.map((x) => (
        <details key={x.id}>
          <summary>
            {x.kind} · {x.text.slice(0, 50)}
          </summary>
          <p>
            {x.day} · {x.text}
          </p>
        </details>
      ))}
      {!matches.length && !found.length && <small>No matches</small>}
    </div>
  )
}
export function Appearance({ s, patch }: Shared) {
  const p = s.prefs
  const set = (v: Partial<Prefs>) => patch({ prefs: { ...p, ...v } })
  const weatherHome = p.sky === 'Weather'
  const labels: Record<string, string> = {
    Graphite: 'Graphite · Dark',
    OLED: 'OLED · Black',
    Paper: 'Paper · Light',
    Monochrome: 'Monochrome · Black and white',
    Weather: 'Weather · Day and night',
  }
  const picker = (key: 'theme' | 'sky' | 'weather' | 'font', label: string) => (
    <label>
      {label}
      <select value={p[key]} onChange={(e) => set({ [key]: e.target.value })}>
        {options[key].map((x) => (
          <option key={x} value={x}>
            {labels[x] || x}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <div className="fields">
      {picker('theme', 'App theme')}
      {p.theme === 'Custom' && (
        <div className="pair">
          {(['accent', 'background'] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                type="color"
                value={p[k]}
                onChange={(e) => set({ [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
      )}
      {picker('sky', 'Home theme')}
      <small>
        Weather changes the entire Now page with local time and conditions.
        Other screens keep your app theme.
      </small>
      {weatherHome && picker('weather', 'Home weather')}
      {weatherHome && p.weather === 'Live' && (
        <>
          <small>
            Enter approximate coordinates. Live mode sends them to Open-Meteo
            hourly while Now is open.
          </small>
          <div className="pair">
            {(['latitude', 'longitude'] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  value={p[k]}
                  onChange={(e) => set({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </>
      )}
      {weatherHome && (
        <label className="switch">
          <input
            type="checkbox"
            checked={p.southern}
            onChange={() => set({ southern: !p.southern })}
          />
          Southern hemisphere seasons on Now
        </label>
      )}
      {picker('font', 'Font')}
      {(
        [
          ['size', 80, 135, 5],
          ['weight', 300, 800, 50],
          ['spacing', -1, 3, 0.1],
          ['density', 75, 130, 5],
        ] as const
      ).map(([k, min, max, step]) => (
        <label key={k}>
          {k} · {p[k]}
          <input
            type="range"
            {...{ min, max, step }}
            value={p[k]}
            onChange={(e) => set({ [k]: +e.target.value })}
          />
        </label>
      ))}
      <button
        className="secondary"
        onClick={() =>
          set({
            theme: defaults.theme,
            sky: defaults.sky,
            weather: defaults.weather,
            font: 'Sans',
            size: 100,
            spacing: 0,
            density: 100,
            weight: 450,
          })
        }
      >
        Reset appearance
      </button>
    </div>
  )
}
export function Rules({ s, patch }: Shared) {
  const [rule, set] = useState(newRule)
  const p = s.prefs
  const change = (v: Partial<Prefs>) => patch({ prefs: { ...p, ...v } })
  return (
    <div className="fields">
      <label>
        Personal rules
        <textarea
          value={p.rules}
          placeholder="Never schedule meetings before 10 AM"
          onChange={(e) => change({ rules: e.target.value })}
        />
      </label>
      <small>
        One per line. The planner enforces “No [task, title word or category]
        before/after [time]”. Other instructions guide connected models.
      </small>
      <div className="pair">
        <label>
          Water interval (min)
          <input
            type="number"
            min="0"
            value={p.water}
            onChange={(e) => change({ water: Math.max(0, +e.target.value) })}
          />
        </label>
        <label>
          Meal reminder
          <input
            type="time"
            value={p.mealtime}
            onChange={(e) => change({ mealtime: e.target.value })}
          />
        </label>
      </div>
      <label>
        Currency label
        <input
          maxLength={5}
          value={p.currency}
          onChange={(e) => change({ currency: e.target.value })}
        />
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={p.predict}
          onChange={() => change({ predict: !p.predict })}
        />
        Delay reminders after repeated dismissals
      </label>
      <h3>Automations</h3>
      <small>
        Run once per day while Luma is open. Device events require Phone tools.
      </small>
      {s.automations.map((a) => (
        <div key={a.id} className="between">
          <label className="switch">
            <input
              type="checkbox"
              checked={a.active}
              onChange={() =>
                patch({
                  automations: s.automations.map((x) =>
                    x === a ? { ...a, active: !a.active } : x,
                  ),
                })
              }
            />
            {a.trigger} · {a.condition} · {a.action} · {a.text}
          </label>
          <button
            aria-label="Delete automation"
            onClick={() =>
              patch({ automations: s.automations.filter((x) => x !== a) })
            }
          >
            <X />
          </button>
        </div>
      ))}
      {(
        [
          ['trigger', triggers],
          ['condition', ['Always', 'Weekdays', 'Open tasks', 'All done']],
          ['action', ['Remind', 'Add task', 'Capture']],
        ] as const
      ).map(([k, choices]) => (
        <label key={k}>
          {k}
          <select
            value={rule[k]}
            onChange={(e) =>
              set({ ...rule, [k]: e.target.value } as Automation)
            }
          >
            {choices.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      ))}
      <input
        aria-label="Automation text"
        value={rule.text}
        placeholder="Task, note or reminder"
        onChange={(e) => set({ ...rule, text: e.target.value })}
      />
      <button
        className="primary"
        disabled={!rule.text.trim()}
        onClick={() => {
          patch({ automations: [...s.automations, rule] })
          set(newRule())
        }}
      >
        Approve automation
      </button>
    </div>
  )
}
export function Privacy({
  s,
  today,
  restore,
}: Shared & { restore: (data: Data) => void }) {
  const [pass, type] = useState(''),
    [status, show] = useState('')
  async function save() {
    try {
      const blob = await encrypt(s, pass)
      const name = 'Luma-' + today + '.luma'
      if (window.Luma) {
        const reader = new FileReader()
        reader.onload = () =>
          native('export', { name, data: String(reader.result).split(',')[1] })
        reader.readAsDataURL(blob)
      } else {
        const a = document.createElement('a')
        a.download = name
        a.href = URL.createObjectURL(blob)
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 3000)
      }
      show('Encrypted backup prepared. Keep the password separately.')
    } catch {
      show('Could not export. Use a secure browser origin or Android.')
    }
  }
  async function load(file?: File) {
    if (!file) return
    try {
      const data = await decrypt(file, pass)
      if (
        confirm(
          'Replace local Luma data with ' +
            data.tasks.length +
            ' tasks and ' +
            data.entries.length +
            ' records? Phone integration, automatic external connections and live weather will be disabled. Review settings afterward.',
        )
      )
        restore(data)
    } catch {
      show('Unable to restore. Check your password and backup file.')
    }
  }
  return (
    <div className="fields">
      <p>
        This device holds {s.tasks.length} tasks, {s.entries.length} records,{' '}
        {s.notes.length} notes, {Object.keys(s.reviews).length} reviews,{' '}
        {s.messages.length +
          s.threads.reduce((n, t) => n + t.messages.length, 0)}{' '}
        messages, {s.sessions.length} sessions and {s.queue.length} queued
        requests.
      </p>
      <small>
        Local app storage is unencrypted. Biometric lock protects app access.
        Device keys and temporary conversations are excluded from app data and
        exports.
      </small>
      <details>
        <summary>What leaves the device?</summary>
        <p>
          {s.prefs.provider} · {route(s.prefs).url}
        </p>
        <p>
          Connected chat includes your message, style, name, mode, instructions,
          rules and next task.{' '}
          {s.prefs.context
            ? 'Up to five approved records are included.'
            : 'Approved memories are excluded.'}{' '}
          {s.prefs.history
            ? 'Up to ten recent messages with this model are included.'
            : 'Chat history is off.'}{' '}
          Temporary chat omits tasks, personal rules, stored memories and saved
          history. Reports require a separate confirmation.
        </p>
        <p>
          Speech may use system cloud services. Live weather shares coordinates
          with Open-Meteo. Android permissions are optional. Widgets and
          reminders can reveal task names outside the app.
        </p>
      </details>
      <label>
        Backup password
        <input
          type="password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          value={pass}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <button className="primary" disabled={pass.length < 10} onClick={save}>
        Export encrypted backup
      </button>
      <label>
        Restore backup
        <input
          disabled={pass.length < 10}
          type="file"
          onChange={(e) => load(e.target.files?.[0])}
        />
      </label>
      <small>{status}</small>
    </div>
  )
}
