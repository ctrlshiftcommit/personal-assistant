import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createData,
  dayKey,
  shift,
  blocked,
  dueTask,
  saveReview,
} from '../src/model.ts'
import { migrate } from '../src/schema.ts'
import { encrypt, decrypt } from '../src/backup.ts'
import {
  command,
  system,
  context,
  route,
  request,
} from '../src/intelligence.ts'
import {
  categorize,
  conflict,
  entry,
  storeEntry,
  index,
  grouped,
  search,
  upcoming,
  period,
  linked,
} from '../src/records.ts'
import {
  propose,
  violation,
  stepsFor,
  estimate,
  makeTask,
  nextMonday,
  debt,
} from '../src/planning.ts'
import { runRules, newRule, reminders, delay } from '../src/actions.ts'
const now = new Date(2026, 4, 3, 10, 0)
const today = dayKey(now)
function fresh() {
  return { ...createData(now), tasks: [] }
}
test('preview migration retains tasks, name and reviews', () => {
  const s = createData(now)
  delete s.prefs
  delete s.entries
  delete s.phone
  assert.equal(migrate(s).tasks[0].title, s.tasks[0].title)
  assert.deepEqual(migrate(s).entries, [])
  assert.equal(migrate(s).phone.overlay, false)
})
test('encrypted backup round trip rejects incorrect password and damaged file', async () => {
  const s = fresh()
  s.entries.push(entry('Fact', 'An approved fact', today))
  const file = await encrypt(s, 'long password')
  assert.ok(!(await file.text()).includes('An approved fact'))
  assert.deepEqual(await decrypt(file, 'long password'), s)
  await assert.rejects(decrypt(file, 'incorrect password'))
  await assert.rejects(decrypt(file.slice(0, file.size - 1), 'long password'))
})
test('planner respects peak hours, constraints, dependencies, capacity, and approval', () => {
  const s = fresh()
  const a = makeTask('Meeting', today, '08:00', 60)
  const b = {
    ...makeTask('Report', today, '09:00', 30),
    after: a.id,
    demanding: true,
    important: true,
  }
  const c = makeTask('Errands', today, '10:00', 30)
  s.tasks = [a, b, c]
  s.prefs.rules = 'Never schedule meetings before 11 AM'
  s.prefs.peak = 15
  assert.ok(violation(a, s))
  const plan = propose(s, today, 'Essentials', now)
  assert.equal(s.tasks[0].time, '08:00')
  const moved = plan.apply()
  assert.equal(moved.find((t) => t.id === a.id).time, '11:00')
  assert.equal(moved.find((t) => t.id === b.id).time, '15:00')
  assert.equal(moved.find((t) => t.id === c.id).day, shift(today, 1))
  assert.equal(blocked(b, moved), true)
  assert.ok(violation({ ...a, after: b.id, time: '14:00' }, s))
  s.prefs.capacity = 10
  assert.equal(propose(s, today, 'Rebalance', now).unplaced.length, 3)
  assert.equal(debt(s, today).overdue, 120)
})
test('templates fill weekday plans on Sunday and cannot overlap', () => {
  const s = fresh()
  s.templates = [makeTask('Study', today), makeTask('Run', today)]
  assert.equal(nextMonday(today), '2026-05-04')
  const p = propose(s, today, 'Next week', now)
  assert.equal(p.moved.length, 10)
  assert.equal(new Set(p.moved.map((t) => t.day + t.time)).size, 10)
  assert.equal(reminders(s, now)[0].id, 'week')
})
test('carry-forward remaps dependencies and avoids double counting debt', () => {
  const a = makeTask('Read', today)
  const b = { ...makeTask('Quiz', today, '10:00'), after: a.id }
  const s = saveReview(
    { ...fresh(), tasks: [a, b] },
    today,
    { win: '', obstacle: '', change: '' },
    [a.id, b.id],
  )
  assert.equal(s.tasks[3].after, s.tasks[2].id)
  assert.equal(debt(s, today).overdue, 0)
  assert.equal(dueTask({ ...s, autoFocus: true }, now), undefined)
})
test('breakdown and estimates use context', () => {
  const t = makeTask('Write a report', today)
  assert.ok(stepsFor(t.title).some((x) => x.label.includes('draft')))
  assert.equal(
    estimate(
      {
        ...fresh(),
        sessions: [
          { title: t.title, category: t.category, success: true, minutes: 40 },
        ],
      },
      t,
    ),
    40,
  )
})
test('facts retain provenance when replaced, graph, search and consolidation respect records', () => {
  const s = fresh()
  const first = entry('Fact', 'My city is Pune', today)
  const second = entry('Fact', 'My city is London', today)
  s.entries = [first]
  assert.equal(conflict(s.entries, second), first)
  s.entries = storeEntry(s, second, first.id)
  assert.ok(s.entries[1].archived)
  assert.equal(s.entries[1].at, first.at)
  assert.ok(linked(second, entry('Event', 'London meeting', shift(today, 4))))
  assert.equal(search(index(s), 'show me london today', today).length, 1)
  assert.equal(grouped(index(s)).length, 1)
  assert.equal(
    upcoming({ ...s, entries: [entry('Birthday', 'Sam', '1998-05-06')] }, today)
      .length,
    1,
  )
})
test('conversation capture parses financial, shopping, hydration and sleep records', () => {
  const s = fresh()
  assert.equal(categorize('spent $12.50 on coffee', today).value, 12.5)
  assert.equal(categorize('I drank 250 ml water', today).value, 250)
  assert.equal(categorize('I slept 8 hours', today).value, 8)
  assert.equal(command(s, 'buy bread and milk', today).change.entries.length, 2)
  assert.equal(
    command(s, 'Set empathy to 90', today).change.personality.Empathy,
    90,
  )
  assert.equal(
    command(s, 'Set theme to Paper', today).change.prefs.theme,
    'Paper',
  )
  assert.ok(command(s, 'Add task Read at 14:30', today).confirm)
  assert.equal(command(s, 'I am tired', today), undefined)
})
test('routine automations run once per day and adapt delays after dismissals', () => {
  const s = fresh()
  s.automations = [
    { ...newRule(), text: 'Morning routine', action: 'Add task' },
  ]
  const first = runRules(s, now)
  assert.equal(first.changes.tasks.length, 1)
  assert.equal(runRules({ ...s, ...first.changes }, now).changes, undefined)
  assert.equal(delay({ ...s, dismissals: [+now, +now] }, +now), 360000)
})
test('report boundaries handle leap month and year rollover', () => {
  assert.deepEqual(period('2024-02-19', 'Month', 0), [
    '2024-02-01',
    '2024-03-01',
  ])
  assert.deepEqual(period(today, 'Year', -1), ['2025-01-01', '2026-01-01'])
})
test('private prompt omits approved memories and task context', () => {
  const s = fresh()
  s.prefs.context = true
  s.entries = [
    { ...entry('Fact', 'personal data', today), approved: true },
    entry('Fact', 'secret', today),
  ]
  const main = makeTask('private task title', today)
  assert.deepEqual(context(s), ['personal data'])
  assert.doesNotMatch(
    system(s, main, true),
    /personal data|secret|private task title/,
  )
  assert.notEqual(route(s.prefs, true).model, route(s.prefs).model)
})
test('metering and rate limits are reported without a live service', async (t) => {
  const s = fresh()
  s.prefs.inputPrice = 2
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      choices: [{ message: { content: 'yes' } }],
      usage: { prompt_tokens: 1000, completion_tokens: 500 },
    }),
  )
  const a = await request(s, 'key', 'question', new AbortController().signal)
  assert.equal(a.usage.cost, 0.002)
  globalThis.fetch.mock.mockImplementation(
    async () => new Response('', { status: 429 }),
  )
  const b = await request(s, 'key', 'question', new AbortController().signal)
  assert.equal(b.usage.status, 429)
  assert.equal(b.failed, true)
})
test('provider setting proposals are allowlisted and require confirmation', async () => {
  const { modelSetting } = await import('../src/intelligence.ts')
  const s = fresh()
  assert.equal(modelSetting(s, 'LUMA_SET provider Other', today), undefined)
  assert.equal(modelSetting(s, 'LUMA_SET theme Paper', today).confirm, true)
  assert.equal(modelSetting(s, 'LUMA_SET size 9999', today), undefined)
  assert.equal(
    command(s, 'Never schedule meetings before 10 AM', today).confirm,
    true,
  )
  assert.equal(command(s, 'Turn off auto focus', today).change.autoFocus, false)
})

test('task and memory proposals require review and leave the original data unchanged', async () => {
  const { modelSetting } = await import('../src/intelligence.ts')
  const s = fresh()
  const initial = JSON.stringify(s)
  const proposal = modelSetting(s, 'LUMA_TASK 2099-12-23 10:30 35 Walk', today)
  assert.equal(proposal.confirm, true)
  assert.equal(proposal.change.tasks.at(-1).minutes, 35)
  assert.equal(
    modelSetting(s, 'LUMA_TASK 2099-02-30 12:00 20 Lunch', today),
    undefined,
  )
  assert.equal(
    modelSetting(s, 'LUMA_TASK 2099-12-23 25:30 10 Walk', today),
    undefined,
  )
  const memory = modelSetting(s, 'LUMA_REMEMBER I prefer mornings', today)
  assert.equal(memory.confirm, true)
  assert.equal(memory.change.entries[0].approved, false)
  assert.equal(JSON.stringify(s), initial)
})
test('connection checks send no personal context and reject unsafe endpoints', async (t) => {
  const s = fresh()
  s.name = 'Private Name'
  s.prefs.instructions = 'Private instructions'
  s.prefs.provider = 'Custom'
  s.prefs.model = 'demo'
  s.prefs.endpoint = 'https://example.org/v1/chat/completions'
  const call = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.doesNotMatch(opts.body, /Private/)
    assert.equal(opts.redirect, 'error')
    return Response.json({ choices: [{ message: { content: 'hello' } }] })
  })
  const check = () =>
    request(
      s,
      'test',
      'Hello',
      new AbortController().signal,
      undefined,
      true,
      false,
      [],
      true,
    )
  assert.equal((await check()).failed, false)
  for (const endpoint of [
    'https://example.org/?key=demo',
    'http://example.org',
    'https://foo:bar@example.org',
  ]) {
    s.prefs.endpoint = endpoint
    assert.equal((await check()).failed, true)
  }
  assert.equal(call.mock.callCount(), 1)
})

test('Graphite replaces Midnight without changing custom colors or home weather', () => {
  const s = fresh()
  assert.equal(s.prefs.theme, 'Graphite')
  const original = {
    ...s.prefs,
    weather: 'Snow',
    sky: 'Weather',
    accent: '#ffdd00',
    background: '#262222',
  }
  for (const theme of [
    'Midnight',
    'OLED',
    'Paper',
    'Custom',
    'Forest',
    'Monochrome',
  ]) {
    const next = migrate({ ...s, prefs: { ...original, theme } })
    assert.deepEqual(next.prefs, {
      ...original,
      theme: theme === 'Midnight' ? 'Graphite' : theme,
    })
  }
})

test('Home weather follows the clock independently of the fixed app theme', () => {
  const s = createData(new Date('2026-05-02T09:00:00'))
  assert.equal(s.prefs.sky, 'Match app')
  for (const sky of ['Weather', 'Time and weather', 'Time', 'Match app']) {
    const prefs = { ...s.prefs, theme: 'Paper', sky, weather: 'Storm' }
    const next = migrate({ ...s, prefs })
    assert.equal(next.prefs.sky, /weather/i.test(sky) ? 'Weather' : 'Match app')
    assert.equal(next.prefs.theme, 'Paper')
    assert.equal(next.prefs.weather, 'Storm')
  }
  for (const msg of ['Set theme to Weather', 'Set home theme to Weather']) {
    const request = command(s, msg, '2026-05-02')
    assert.equal(request.confirm, true)
    assert.equal(request.change.prefs.sky, 'Weather')
    assert.equal(request.change.prefs.theme, s.prefs.theme)
  }
})
