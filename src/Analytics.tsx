import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { shift, forDay, localDay, type Data } from './model'
import { total, debt } from './planning'
import { period } from './records'
import { request, enabled } from './intelligence'
import { Insights } from './pages'
import type { Kind, Shared } from './schema'
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
function correlation(xs: number[], ys: number[]) {
  if (xs.length < 3) return 'Need 3 paired days'
  const dx = xs.map((x) => x - mean(xs)),
    dy = ys.map((y) => y - mean(ys))
  const cov = mean(dx.map((x, i) => x * dy[i]))
  const score =
    cov / Math.sqrt(mean(dx.map((x) => x * x)) * mean(dy.map((y) => y * y)))
  return Number.isFinite(score)
    ? 'r = ' + score.toFixed(2)
    : 'Need more variation'
}
function completion(s: Data, date: string) {
  const tasks = forDay(s, date).filter((t) => !t.sample)
  return tasks.filter((t) => t.done).length / tasks.length
}
const days = (day: string, count: number) =>
  Array.from({ length: count }, (_, i) => shift(day, i))
function streak(dates: string[]) {
  let last = '',
    run = 0,
    best = 0
  for (const d of [...new Set(dates)].sort()) {
    run = last && shift(last, 1) === d ? run + 1 : 1
    last = d
    best = Math.max(run, best)
  }
  return best
}
function compare(s: Data, start: string, today: string) {
  const week = (date: string) =>
    days(date, 7)
      .filter((d) => d <= today)
      .map((d) => completion(s, d))
      .filter(Number.isFinite)
  const a = week(shift(start, -7)),
    b = week(start)
  return (
    'Prior week ' +
    (a.length ? Math.round(100 * mean(a)) + '%' : '—') +
    ' · Trial ' +
    (b.length ? Math.round(100 * mean(b)) + '%' : '—') +
    ' · ' +
    b.length +
    '/7 days with plans'
  )
}
export function Analytics({
  s,
  patch,
  today,
  apiKey,
  capture,
  select,
}: Shared & {
  apiKey: string
  capture: (kind: Kind) => void
  select: (d: string) => void
}) {
  const [unit, choose] = useState('Week'),
    [offset, step] = useState(0),
    [report, write] = useState(''),
    [busy, wait] = useState(false)
  const [start, end] = period(today, unit, offset)
  const inRange = (i: { day: string }) => i.day >= start && i.day < end
  const tasks = s.tasks.filter((t) => !t.sample && inRange(t))
  const sessions = s.sessions.filter(inRange)
  const notes = s.entries.filter((e) => !e.archived && inRange(e))
  const count = Math.round((+localDay(end) - +localDay(start)) / 86400000)
  const dates = days(start, count)
  const bucket = unit === 'Year' ? 12 : count
  const bars = Array.from({ length: bucket }, (_, i) => {
    const group =
      unit === 'Year'
        ? dates.filter((d) => +d.slice(5, 7) === i + 1)
        : [dates[i]]
    const selected = tasks.filter((t) => group.includes(t.day))
    return {
      day: group[0],
      n: selected.length,
      done: selected.filter((t) => t.done).length,
    }
  })
  const done = tasks.filter((t) => t.done).length
  const spent = notes.filter((e) => e.kind === 'Expense')
  const sum = (kind: Kind) =>
    notes.filter((e) => e.kind === kind).reduce((v, e) => v + e.value, 0)
  const bucketSum = (kind: Kind) =>
    [
      ...new Set(
        notes.filter((e) => e.kind === kind).map((e) => e.tag || e.text),
      ),
    ]
      .map((tag) => {
        const list = notes.filter(
          (e) => e.kind === kind && (e.tag || e.text) === tag,
        )
        return {
          tag,
          n: list.length,
          sum: list.reduce((v, x) => v + x.value, 0),
        }
      })
      .sort((a, b) => b.n - a.n)
  const outstanding = debt(s, today)
  async function generate(month: boolean) {
    const [a, b] = period(today, month ? 'Month' : 'Week', 0)
    const data = s.tasks.filter((t) => !t.sample && t.day >= a && t.day < b)
    const evidence =
      data.filter((t) => t.done).length +
      ' of ' +
      data.length +
      ' planned tasks finished. ' +
      Math.round(total(s.sessions.filter((t) => t.day >= a && t.day < b))) +
      ' minutes focused.'
    const memories = month
      ? s.entries
          .filter((e) => !e.archived && e.approved && e.day >= a && e.day < b)
          .map((e) => e.text)
      : []
    const narrative =
      evidence +
      ' ' +
      (memories.length
        ? 'Your highlights included ' + memories.join(' · ') + '. '
        : '') +
      (data.some((t) => !t.done)
        ? 'Start your next plan with one unfinished priority.'
        : 'Protect a repeatable time for the next goal.')
    const prompt =
      'Write a short ' +
      (month ? 'monthly retrospective' : 'weekly report') +
      ' with evidence and one actionable suggestion. ' +
      evidence +
      ' ' +
      memories.join(' / ')
    if (
      !enabled(s, apiKey) ||
      !confirm(
        'Send the following to ' +
          s.prefs.provider +
          ' for a report?\n' +
          prompt,
      )
    ) {
      write(narrative)
      return
    }
    wait(true)
    const result = await request(
      s,
      apiKey,
      prompt,
      AbortSignal.timeout(40000),
      undefined,
      true,
      true,
    )
    patch({ usage: [...s.usage, result.usage] })
    write(result.failed ? result.answer + ' ' + narrative : result.answer)
    wait(false)
  }
  return (
    <>
      <h1>Insights</h1>
      <div className="between">
        <div className="chips">
          {['Day', 'Week', 'Month', 'Year'].map((u) => (
            <button
              key={u}
              aria-pressed={u === unit}
              onClick={() => {
                step(0)
                choose(u)
              }}
            >
              {u}
            </button>
          ))}
        </div>
        <div className="inline">
          <button
            className="icon"
            aria-label="Previous period"
            onClick={() => step(offset - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="icon"
            disabled={!offset}
            aria-label="Next period"
            onClick={() => step(offset + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <section className="block data">
        <small>
          {start} – {shift(end, -1)} · Excludes examples
        </small>
        <div className="metrics">
          <div>
            <h2>
              {done}/{tasks.length}
            </h2>
            <small>Tasks finished</small>
          </div>
          <div>
            <h2>{total(tasks)}m</h2>
            <small>Planned</small>
          </div>
          <div>
            <h2>{Math.round(total(sessions))}m</h2>
            <small>Timed focus</small>
          </div>
        </div>
        <div className="bars">
          {bars.map((b, i) => (
            <button
              key={i}
              title={b.day + ' · ' + b.done + '/' + b.n}
              onClick={() => select(b.day)}
            >
              <span
                style={{ height: (b.n ? (b.done / b.n) * 100 : 0) + '%' }}
              />
              <small>{unit === 'Year' ? i + 1 : b.day.slice(8)}</small>
            </button>
          ))}
        </div>
        <details>
          <summary>Planned vs actual</summary>
          {tasks.map((t) => (
            <p key={t.id}>
              {t.day} · {t.time} · {t.title}
              <small>
                {t.minutes} min planned ·{' '}
                {Math.round(total(s.sessions.filter((x) => x.task === t.id)))}{' '}
                min timed ·{' '}
                {t.completedAt
                  ? 'Finished ' + new Date(t.completedAt).toLocaleTimeString()
                  : t.done
                    ? 'Done'
                    : 'Open'}
              </small>
            </p>
          ))}
        </details>
        <details>
          <summary>Time allocation</summary>
          {[...new Set(sessions.map((x) => x.category))].map((k) => (
            <p key={k}>
              {k} ·{' '}
              {Math.round(total(sessions.filter((x) => x.category === k)))} min
            </p>
          ))}
          <small>Untracked time is excluded.</small>
        </details>
      </section>
      <div className="columns">
        <section className="block">
          <h2>Daily patterns</h2>
          <p>
            {sum('Water')} ml water ·{' '}
            {notes.filter((e) => e.kind === 'Meal').length} meals
          </p>
          <div className="chips">
            {(
              ['Sleep', 'Mood', 'Screen', 'Water', 'Habit', 'Meal'] as Kind[]
            ).map((k) => (
              <button key={k} onClick={() => capture(k)}>
                + {k}
              </button>
            ))}
          </div>
          {(['Sleep', 'Mood', 'Screen'] as Kind[]).map((k) => {
            const pairs = dates
              .map((d) => [
                mean(
                  notes
                    .filter((e) => e.day === d && e.kind === k)
                    .map((e) => e.value),
                ),
                completion(s, d),
              ])
              .filter((a) => a.every(Number.isFinite))
            return (
              <p className="between" key={k}>
                {k}
                <small>
                  {correlation(
                    pairs.map((x) => x[0]),
                    pairs.map((x) => x[1]),
                  )}
                </small>
              </p>
            )
          })}
          <small>
            Correlation with same-day task completion. Associations do not
            establish cause.
          </small>
          <details>
            <summary>7-day experiments</summary>
            <button className="link" onClick={() => capture('Experiment')}>
              Start an experiment
            </button>
            {s.entries
              .filter((e) => e.kind === 'Experiment')
              .map((e) => (
                <p key={e.id}>
                  {e.text}
                  <small>
                    {e.day} · {compare(s, e.day, today)}
                  </small>
                </p>
              ))}
          </details>
        </section>
        <section className="block">
          <h2>Spending</h2>
          <p>
            {s.prefs.currency} {sum('Expense').toFixed(2)} · {spent.length}{' '}
            expenses
          </p>
          {bucketSum('Expense')
            .sort((a, b) => b.sum - a.sum)
            .map((x) => (
              <p key={x.tag} className="between">
                {x.tag}
                <strong>{x.sum.toFixed(2)}</strong>
              </p>
            ))}
          <button className="link" onClick={() => capture('Expense')}>
            Log expense
          </button>
          <details open>
            <summary>Time debt</summary>
            <p>
              {outstanding.overdue} min outstanding · {outstanding.tomorrow} min
              planned tomorrow
            </p>
            <small>
              {outstanding.room < 0
                ? -outstanding.room + ' min over capacity if carried forward.'
                : 'Within your daily limit if carried forward.'}
            </small>
          </details>
          <details>
            <summary>Delay patterns</summary>
            <button className="link" onClick={() => capture('Delay')}>
              Record a reason
            </button>
            {bucketSum('Delay').map((x) => (
              <p key={x.tag}>
                {x.tag} · {x.n} times
              </p>
            ))}
          </details>
        </section>
      </div>
      <section className="block data">
        <h2>Year of activity</h2>
        <div className="heat">
          {days(shift(today, -363), 364).map((d) => {
            const rate = completion(s, d)
            return (
              <button
                key={d}
                title={d}
                aria-label={d}
                onClick={() => select(d)}
                style={{ opacity: isNaN(rate) ? 0.09 : 0.24 + rate * 0.76 }}
              />
            )
          })}
        </div>
        <small>
          Longest focus ·{' '}
          {Math.round(Math.max(0, ...s.sessions.map((x) => x.minutes)))} min ·
          Best completion streak ·{' '}
          {streak(s.tasks.filter((t) => t.done && !t.sample).map((t) => t.day))}{' '}
          days
        </small>
        {bucketSum('Habit').map((h) => (
          <small key={h.tag}>
            {h.tag} ·{' '}
            {streak(
              s.entries
                .filter(
                  (e) => e.kind === 'Habit' && (e.tag || e.text) === h.tag,
                )
                .map((e) => e.day),
            )}{' '}
            day record
          </small>
        ))}
        <div className="chips">
          <button disabled={busy} onClick={() => generate(false)}>
            Weekly report
          </button>
          <button disabled={busy} onClick={() => generate(true)}>
            Monthly reflection
          </button>
        </div>
        {busy ? 'Writing…' : <p>{report}</p>}
      </section>
      <div className="legacy">
        <Insights s={s} today={today} />
      </div>
    </>
  )
}
