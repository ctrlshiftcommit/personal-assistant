import { useEffect, useState } from 'react'
import { Network, Plus, Search, ScanText, X } from './icons'
import { kinds, type Kind, type RecordItem, type Shared } from './schema'
import {
  categorize,
  conflict,
  entry,
  grouped,
  index,
  linked,
  numeric,
  search,
  storeEntry,
  type Result,
} from './records'
import { shift } from './model'
import { Memory } from './pages'

export function Capture({
  s,
  patch,
  today,
  close,
  original,
  initial = '',
  kind,
}: {
  close: () => void
  original?: RecordItem
  initial?: string
  kind?: Kind
} & Shared) {
  const [e, set] = useState(
    original ??
      (kind
        ? entry(kind, kind === 'Document' ? '' : initial, today)
        : categorize(initial, today)),
  )
  const [auto, detect] = useState(!original && !kind)
  const [status, tell] = useState('')
  const change = (fields: Partial<RecordItem>) => {
    detect(false)
    set({ ...e, ...fields })
  }
  const other = conflict(s.entries, e)
  async function read(file?: File) {
    if (!file) return
    tell('Reading on this device…')
    try {
      if (file.size > 16000000) throw Error()
      const text = file.type.startsWith('image/')
        ? await import('./ocr').then(({ scan }) => scan(file))
        : await file.text()
      if (!text.trim()) throw Error()
      detect(false)
      change({
        source: file.name,
        text: text.slice(0, 80000),
        kind: 'Document',
      })
      tell('Review the text before saving.')
    } catch {
      tell(
        'Could not read this file. Try a clear image or a text file under 16 MB.',
      )
    }
  }
  useEffect(() => {
    if (kind !== 'Document' || !initial) return
    try {
      const bytes = Uint8Array.from(atob(initial), (char) => char.charCodeAt(0))
      void read(new File([bytes], 'Shared page.jpg', { type: 'image/jpeg' }))
    } catch {
      tell('Could not load this image.')
    }
  }, [])
  const save = (replace?: string) => {
    patch({ entries: storeEntry(s, { ...e, text: e.text.trim() }, replace) })
    close()
  }
  return (
    <div className="fields">
      <textarea
        autoFocus
        aria-label="Capture text"
        rows={e.kind === 'Journal' || e.kind === 'Document' ? 7 : 3}
        value={e.text}
        placeholder="A thought, “buy milk” or “spent 12 on lunch”…"
        onChange={(ev) => {
          const text = ev.target.value
          if (!auto) return change({ text })
          set({ ...categorize(text, e.day), text, id: e.id, at: e.at })
        }}
      />
      <div className="pair">
        <label>
          Category
          <select
            value={e.kind}
            onChange={(ev) => {
              detect(false)
              change({ kind: ev.target.value as Kind })
            }}
          >
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            value={e.day}
            onChange={(ev) => change({ day: ev.target.value })}
          />
        </label>
      </div>
      {numeric[e.kind] && (
        <label>
          {numeric[e.kind]}
          <input
            type="number"
            min="0"
            value={e.value || ''}
            onChange={(ev) => {
              detect(false)
              change({ value: +ev.target.value })
            }}
          />
        </label>
      )}
      {e.kind === 'Person' && (
        <label>
          Follow up on
          <input
            type="date"
            value={e.until || shift(e.day, 14)}
            onChange={(ev) => change({ until: ev.target.value })}
          />
        </label>
      )}
      <label>
        Topic or category
        <input
          value={e.tag}
          placeholder="Connect related records"
          onChange={(ev) => {
            detect(false)
            change({ tag: ev.target.value })
          }}
        />
      </label>
      {other && (
        <div className="block">
          <h3>Which fact is current?</h3>
          <p>{other.text}</p>
          <button className="link" onClick={close}>
            Keep previous fact
          </button>
        </div>
      )}
      <button
        className="primary"
        disabled={
          !e.text.trim() ||
          !e.day ||
          (!!numeric[e.kind] &&
            (e.value <= 0 || (e.kind === 'Mood' && e.value > 10)))
        }
        onClick={() => save(other?.id)}
      >
        {other
          ? 'Archive previous and use new fact'
          : 'Save ' + e.kind.toLowerCase()}
      </button>
      <details>
        <summary>Memory controls</summary>
        <label>
          Source confidence
          <select
            value={e.confidence}
            onChange={(ev) =>
              change({
                confidence: ev.target.value as RecordItem['confidence'],
              })
            }
          >
            <option>Confirmed</option>
            <option>Statement</option>
            <option>Inference</option>
          </select>
        </label>
        <label className="switch">
          <input
            type="checkbox"
            checked={e.temporary}
            onChange={() => change({ temporary: !e.temporary })}
          />
          Short-term · omit from biography
        </label>
        <label className="switch">
          <input
            type="checkbox"
            checked={e.approved}
            onChange={() => change({ approved: !e.approved })}
          />
          Approve for monthly reflection and optional coach context
        </label>
      </details>
      <label className="inline scan">
        <ScanText />
        Scan image or import text
        <input
          type="file"
          accept="image/*,text/*"
          onChange={(ev) => void read(ev.target.files?.[0])}
        />
      </label>
      <small>
        {status ||
          'English OCR runs offline. Only the extracted text is saved.'}
      </small>
      {original && (
        <button
          className="danger"
          onClick={() => {
            if (confirm('Delete this record?')) {
              patch({ entries: s.entries.filter((x) => x.id !== e.id) })
              close()
            }
          }}
        >
          Delete record
        </button>
      )}
    </div>
  )
}
function Graph({ items }: { items: Result[] }) {
  const [selected, choose] = useState('')
  const center = items.find((x) => x.id === selected) ?? items[0]
  if (!center) return <p>Save an entry to start your graph.</p>
  const neighbors = items.filter((x) => linked(center, x)).slice(0, 10)
  return (
    <section className="block graph">
      <select
        aria-label="Graph center"
        value={center.id}
        onChange={(e) => choose(e.target.value)}
      >
        {items.map((e) => (
          <option key={e.id} value={e.id}>
            {e.kind} · {e.text.slice(0, 50)}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 420 335" role="group" aria-label="Memory connections">
        {neighbors.map((item, i) => {
          const angle = (i * Math.PI * 2) / neighbors.length - Math.PI / 2
          const x = 210 + 148 * Math.cos(angle),
            y = 168 + 130 * Math.sin(angle)
          return (
            <g
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => choose(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') choose(item.id)
              }}
            >
              <line
                x1="210"
                y1="168"
                x2={x}
                y2={y}
                stroke="currentColor"
                opacity=".32"
              />
              <circle
                cx={x}
                cy={y}
                r="19"
                fill="var(--panel)"
                stroke="var(--accent)"
              />
              <text x={x} y={y + 4}>
                {item.kind === 'Note' ? 'Note' : item.kind.slice(0, 3)}
              </text>
              <text x={x} y={y + 33}>
                {item.text.slice(0, 14)}
              </text>
            </g>
          )
        })}
        <circle cx="210" cy="168" r="45" fill="var(--accent)" />
        <text style={{ fill: 'var(--on-accent)' }} x="210" y="172">
          {center.kind}
        </text>
      </svg>
      <p>{center.text}</p>
      <small>
        Links use common topics, words or dates. Select a neighbor to explore
        it.
      </small>
    </section>
  )
}
export function Library({
  s,
  today,
  patch,
  capture,
  reflect,
}: {
  capture: (kind?: Kind, e?: RecordItem) => void
  reflect: (text: string) => void
} & Shared) {
  const [tab, view] = useState('Timeline')
  const [q, query] = useState(''),
    [date, day] = useState(''),
    [span, range] = useState('Month')
  const list = search(index(s), q, today).filter(
    (i) =>
      !date ||
      (span === 'Week'
        ? i.day >= date && i.day < shift(date, 7)
        : i.day.startsWith(date.slice(0, span === 'Month' ? 7 : 10))),
  )
  const render = (item: Result) => {
    const e = s.entries.find((x) => x.id === item.id)
    return (
      <article key={item.id} className="record">
        <div className="between">
          <small>
            {item.kind} · {item.day} {item.tag} {e && ' · ' + e.confidence}
          </small>
          {e && (
            <button className="link" onClick={() => capture(undefined, e)}>
              Edit
            </button>
          )}
        </div>
        <p>{item.text}</p>
        {!!e?.value && (
          <strong>
            {e.value} {numeric[e.kind]}
          </strong>
        )}
        {e?.kind === 'Person' && (
          <button
            className="link"
            onClick={() =>
              patch({
                entries: storeEntry(s, { ...e, until: shift(today, 14) }),
              })
            }
          >
            Followed up · remind in 14 days
          </button>
        )}
        {e?.kind === 'Journal' && (
          <button
            className="link"
            onClick={() =>
              reflect(
                'Reflect on this journal entry and ask a useful question. ' +
                  item.text,
              )
            }
          >
            Reflect with coach
          </button>
        )}
      </article>
    )
  }
  const groups = grouped(list)
  return (
    <>
      <div className="between">
        <h1>Memory</h1>
        <button className="primary" onClick={() => capture()}>
          <Plus size={16} />
          Capture
        </button>
      </div>
      <div className="toolbar">
        <Search />
        <input
          placeholder="Find tasks yesterday, expenses, people…"
          aria-label="Life search"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        {q && (
          <button onClick={() => query('')}>
            <X />
          </button>
        )}
      </div>
      <div className="viewPicker">
        <Network size={18} />
        <select
          aria-label="Memory view"
          value={tab}
          onChange={(e) => view(e.target.value)}
        >
          {[
            'Timeline',
            'Graph',
            'Biography',
            'Summaries',
            'Journal',
            'Shopping',
            'Archive',
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <div className="columns">
        <section className="block">
          {tab === 'Timeline' && (
            <>
              <div className="pair">
                <select
                  value={span}
                  aria-label="Time range"
                  onChange={(e) => range(e.target.value)}
                >
                  <option>Month</option>
                  <option>Week</option>
                  <option>Day</option>
                </select>
                <input
                  type="date"
                  aria-label="Starting date"
                  value={date}
                  onChange={(e) => day(e.target.value)}
                />
              </div>
              <p>{list.length} records</p>
              {list.slice(0, 150).map(render)}
              {list.length > 150 && (
                <small>Narrow your dates to show older records.</small>
              )}
            </>
          )}
          {tab === 'Graph' && <Graph items={list} />}
          {tab === 'Biography' && (
            <>
              <h2>My biography</h2>
              <textarea
                rows={6}
                aria-label="Biography"
                value={s.prefs.biography}
                onChange={(e) =>
                  patch({ prefs: { ...s.prefs, biography: e.target.value } })
                }
              />
              <h3>Lasting memories</h3>
              {list
                .filter((x) =>
                  s.entries.some((e) => e.id === x.id && !e.temporary),
                )
                .map(render)}
            </>
          )}
          {tab === 'Archive' && s.entries.filter((e) => e.archived).map(render)}
          {tab === 'Summaries' &&
            groups.map(([group, records]) => (
              <details key={group}>
                <summary>
                  {group} · {records.length}
                </summary>
                <p>
                  {records
                    .map((x) => x.text.split(/[.!?]/)[0].slice(0, 70))
                    .join(' · ')}
                </p>
                {records.map((x) => (
                  <div key={x.id}>
                    <small>
                      {x.at ? new Date(x.at).toLocaleString() : x.day}
                    </small>
                    {render(x)}
                  </div>
                ))}
              </details>
            ))}
          {tab === 'Journal' && (
            <>
              <button className="primary" onClick={() => capture('Journal')}>
                Write entry
              </button>
              {list.filter((x) => x.kind === 'Journal').map(render)}
            </>
          )}
          {tab === 'Shopping' && (
            <>
              <button className="primary" onClick={() => capture('Shopping')}>
                Add item
              </button>
              {Array.from(
                new Set(
                  s.entries
                    .filter((e) => e.kind === 'Shopping')
                    .map((e) => e.tag),
                ),
              ).map((tag) => (
                <section key={tag}>
                  <h3>{tag || 'General'}</h3>
                  {s.entries
                    .filter((e) => e.kind === 'Shopping' && e.tag === tag)
                    .map((e) => (
                      <label className="switch" key={e.id}>
                        <input
                          type="checkbox"
                          checked={!!e.done}
                          onChange={() =>
                            patch({
                              entries: storeEntry(s, { ...e, done: !e.done }),
                            })
                          }
                        />
                        {e.text}
                      </label>
                    ))}
                </section>
              ))}
            </>
          )}
        </section>
        <div className="notebook">
          <Memory {...{ s, today, patch }} />
        </div>
      </div>
    </>
  )
}
