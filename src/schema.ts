import type { Task, Data } from './model.ts'
export const kinds = [
  'Thought',
  'Fact',
  'Person',
  'Event',
  'Birthday',
  'Journal',
  'Shopping',
  'Expense',
  'Meal',
  'Water',
  'Sleep',
  'Mood',
  'Screen',
  'Habit',
  'Experiment',
  'Delay',
  'Goal',
  'Document',
] as const
export type Kind = (typeof kinds)[number]
export type RecordItem = {
  id: string
  day: string
  text: string
  kind: Kind
  at: number
  tag: string
  value: number
  approved: boolean
  temporary: boolean
  confidence: 'Statement' | 'Confirmed' | 'Inference'
  done?: boolean
  until?: string
  source?: string
  archived?: boolean
}
export type Message = {
  role: 'user' | 'assistant'
  content: string
  date?: string
  why?: string
  source?: string
  endpoint?: string
  failed?: boolean
}
export const modes = [
  'General assistant',
  'Personal trainer',
  'Productivity coach',
  'Study partner',
  'Financial coach',
]
export const themes = [
  'Graphite',
  'OLED',
  'Paper',
  'Forest',
  'Monochrome',
  'Custom',
]
export const defaults = {
  theme: 'Graphite',
  accent: '#82dfc0',
  background: '#121414',
  font: 'Sans',
  size: 100,
  weight: 450,
  spacing: 0,
  density: 100,
  orb: 0,
  weather: 'Clear',
  sky: 'Match app',
  latitude: '',
  longitude: '',
  southern: false,
  biography: '',
  rules: '',
  peak: 9,
  capacity: 480,
  mode: modes[0],
  challenge: false,
  instructions: '',
  voice: '',
  speed: 1,
  water: 0,
  mealtime: '',
  currency: 'USD',
  predict: true,
  provider: 'Groq',
  endpoint: '',
  model: '',
  small: '',
  inputPrice: 0,
  outputPrice: 0,
  queue: false,
  context: false,
  history: true,
}
export type Prefs = typeof defaults
export const triggers = [
  'Morning',
  'Evening',
  'Sunday',
  'Task completed',
  'Focus finished',
  'Low mood',
  'Charging',
  'Bluetooth',
  'Arrival',
] as const
export type Automation = {
  id: string
  trigger: (typeof triggers)[number]
  condition: 'Always' | 'Weekdays' | 'Open tasks' | 'All done'
  action: 'Remind' | 'Add task' | 'Capture'
  text: string
  active: boolean
  last?: string
}
export type Session = {
  day: string
  id: string
  task: string
  title: string
  category: Task['category']
  start: number
  minutes: number
  success: boolean
}
export const phones = {
  track: false,
  overlay: false,
  intent: false,
  notifications: false,
  ongoing: false,
  charging: false,
  bluetooth: false,
  location: false,
  apps: '',
  limit: 15,
  device: '',
  place: '',
  latitude: '',
  longitude: '',
  radius: 200,
  hardware: false,
  adaptive: true,
}
export type Phone = typeof phones
export type Usage = {
  day: string
  provider: string
  model: string
  input: number
  output: number
  cost: number
  status: number
}
export function extras() {
  return {
    setupComplete: false,
    prefs: { ...defaults },
    phone: { ...phones },
    entries: [] as RecordItem[],
    sessions: [] as Session[],
    templates: [] as Task[],
    automations: [] as Automation[],
    threads: [] as { title: string; messages: Message[] }[],
    thread: 'Main',
    usage: [] as Usage[],
    queue: [] as { id: string; day: string; text: string; provider: string }[],
    dismissals: [] as number[],
  }
}
export type Extras = ReturnType<typeof extras>
export type Patch = (changes: Partial<Data>) => void
export type Shared = { s: Data; patch: Patch; today: string }
export const panels = [
  'Commands',
  'Capture',
  'Planner',
  'Goals',
  'Appearance',
  'Coach studio',
  'Models & usage',
  'Rules & automations',
  'Privacy & backups',
  'Phone tools',
  'History',
] as const
export type Panel = (typeof panels)[number]
export type Open = (page: Panel) => void
export function migrate(old: Data): Data {
  if (
    !Array.isArray(old.tasks) ||
    !Array.isArray(old.messages) ||
    !Array.isArray(old.notes) ||
    !old.layout?.length ||
    !old.reviews ||
    !old.personality ||
    !old.snooze ||
    !old.outcomes ||
    !old.hidden
  )
    throw Error('Invalid Luma data')
  const updated = {
    ...extras(),
    ...old,
    prefs: { ...defaults, ...old.prefs },
    phone: { ...phones, ...old.phone },
  }
  // Both former weather modes now follow the local clock.
  if (updated.prefs.sky === 'Time and weather') updated.prefs.sky = 'Weather'
  if (updated.prefs.sky !== 'Weather') updated.prefs.sky = defaults.sky
  if (updated.prefs.theme === 'Midnight') updated.prefs.theme = defaults.theme
  if (
    !updated.entries.every(
      (e) => kinds.includes(e.kind) && typeof e.text === 'string',
    ) ||
    !updated.tasks.every(
      (t) => typeof t.title === 'string' && typeof t.time === 'string',
    )
  )
    throw Error('Invalid records')
  return updated
}
