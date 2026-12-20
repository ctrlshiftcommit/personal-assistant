import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, Mic, MicOff, GitBranch, Shield } from 'lucide-react'
import {
  advice,
  dayKey,
  lengthOf,
  recommend,
  rename,
  uid,
  type Task,
  type Data,
} from './model'
import {
  context,
  system,
  services,
  route,
  command,
  modelSetting,
  enabled,
  localAdvice,
  request,
} from './intelligence'
import { modes, type Shared, type Message, type Open } from './schema'
import { CoachInput } from './pages'
import { Orb } from './Scene'
import { native } from './native'
type ChatProps = Omit<Shared, 'today'> & {
  main?: Task
  focus: (t: Task, coach: boolean) => void
  initial: string
  clear: () => void
  settings: () => void
  apiKey: string
  open: Open
}
type Recognition = {
  onresult: (e: { results: { transcript: string }[][] }) => void
  onend: () => void
  onerror: (e: { error: string }) => void
  start: () => void
  abort: () => void
}
declare global {
  interface Window {
    webkitSpeechRecognition?: new () => Recognition
  }
}
export function Chat({
  s,
  patch,
  main,
  focus,
  initial,
  clear,
  settings,
  apiKey,
  open,
}: ChatProps) {
  const [incognito, hide] = useState(false),
    [temporary, temp] = useState<Message[]>([])
  const [busy, wait] = useState(false),
    [voice, talk] = useState(false),
    [speaker, speaking] = useState(false),
    [typing, type] = useState(false),
    [hint, error] = useState('')
  const log = useRef<HTMLDivElement>(null),
    active = useRef<AbortController | null>(null),
    latest = useRef(s),
    recognition = useRef<Recognition | null>(null)
  latest.current = s
  const messages = incognito ? temporary : s.messages
  const connected = enabled(s, apiKey)
  const today = dayKey(new Date())
  function silence() {
    native('stopVoice')
    window.speechSynthesis?.cancel()
    speaking(false)
  }
  function speak(answer: string) {
    if (!voice) return
    speaking(true)
    if (window.Luma) {
      native('speak', {
        text: answer,
        rate: s.prefs.speed,
        voice: s.prefs.voice,
      })
      return
    }
    if (!window.speechSynthesis) {
      speaking(false)
      return
    }
    const line = new SpeechSynthesisUtterance(answer)
    line.voice =
      speechSynthesis.getVoices().find((v) => v.name === s.prefs.voice) ?? null
    line.rate = s.prefs.speed
    line.onend = line.onerror = () => speaking(false)
    speechSynthesis.speak(line)
  }
  async function send(text: string) {
    if (busy) return
    silence()
    const name = rename(text)
    const history: Message[] = [
      ...messages,
      { role: 'user', content: text, date: today },
    ]
    const save = (msgs: Message[]) =>
      incognito ? temp(msgs) : patch({ messages: msgs })
    save(history)
    wait(true)
    const controller = new AbortController()
    active.current = controller
    const timeout = setTimeout(() => controller.abort(), 40000)
    const local = incognito ? undefined : command(s, text, today)
    const contextItems = context(s, incognito)
    let answer: string,
      why = 'Local response based on your message.'
    if (name && !incognito) {
      patch({ name, named: true })
      answer = 'I’ll go by ' + name + ' from now on.'
    } else if (local) {
      const ok = !local.confirm || confirm(local.reply)
      if (ok) patch(local.change)
      answer = local.confirm
        ? ok
          ? 'Change applied.'
          : 'Kept the previous value.'
        : local.reply
      if (/energy right now/.test(answer))
        why =
          'I noticed words suggesting low energy or frustration. You can choose whether the suggestion fits.'
    } else if (connected) {
      const result = await request(
        s,
        apiKey,
        text,
        controller.signal,
        main,
        incognito,
        false,
        s.prefs.context ? messages : [],
      )
      clearTimeout(timeout)
      if (active.current !== controller) return
      answer = result.answer
      if (!incognito) {
        const current = latest.current
        const changes: Partial<Data> = {
          usage: [...current.usage, result.usage],
        }
        const proposal = modelSetting(current, answer, today)
        if (proposal) {
          if (confirm(proposal.reply)) {
            Object.assign(changes, proposal.change)
            answer = 'Updated your preferences.'
          } else answer = 'Kept your previous preferences.'
        }
        if (result.failed && s.prefs.queue) {
          changes.queue = [
            ...current.queue,
            { id: uid(), text, day: today, provider: s.prefs.provider },
          ]
          answer += ' Saved to the offline queue for manual retry.'
        }
        patch(changes)
      }
      why =
        'Sent to ' +
        s.prefs.provider +
        ' · ' +
        result.usage.model +
        '. ' +
        (incognito
          ? 'Temporary chat.'
          : 'Mode · ' +
            s.prefs.mode +
            '. ' +
            (main ? 'Next task · ' + main.title + '. ' : '') +
            'Approved memories supplied · ' +
            (contextItems.join(' / ') || 'none'))
    } else {
      answer = localAdvice(s, text, incognito ? undefined : main)
      why =
        'Offline guidance · ' +
        s.prefs.mode +
        '. ' +
        (incognito
          ? 'No saved task or memories used.'
          : 'Suggestions use your current task, tone and ' +
            (s.adaptive
              ? s.outcomes.length + ' focus outcomes.'
              : 'default timer.') +
            ' No memory records used.')
    }
    clearTimeout(timeout)
    save([...history, { role: 'assistant', content: answer, date: today, why }])
    wait(false)
    speak(answer)
  }
  const sendRef = useRef(send)
  sendRef.current = send
  useEffect(() => {
    if (!initial) return
    clear()
    if (initial === '@voice') {
      if (
        confirm(
          'Start hands-free voice with your device speech service? Audio may be processed online.',
        )
      )
        talk(true)
    } else void send(initial)
  }, [initial])
  useEffect(() => {
    return () => {
      active.current?.abort()
      active.current = null
      silence()
    }
  }, [])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, busy])
  useEffect(() => {
    const event = (ev: Event) => {
      const { kind, text } = (ev as CustomEvent).detail
      if (kind === 'speechEnd') speaking(false)
      if (kind === 'heard' && text && voice) void sendRef.current(text)
      if (kind === 'voiceError') {
        error(text)
        talk(false)
        silence()
      }
    }
    window.addEventListener('device', event)
    return () => window.removeEventListener('device', event)
  }, [voice])
  useEffect(() => {
    if (!voice || busy || speaker) return
    if (window.Luma) {
      native('listen')
      return () => {
        native('cancelListen')
      }
    }
    if (!window.webkitSpeechRecognition) {
      error('Speech recognition is unavailable in this browser.')
      talk(false)
      return
    }
    const mic = new window.webkitSpeechRecognition()
    recognition.current = mic
    let repeat = true
    let timeout: number
    mic.onresult = (e) => {
      if (repeat) void sendRef.current(e.results[0][0].transcript)
    }
    mic.onend = () => {
      if (repeat)
        timeout = window.setTimeout(() => {
          if (repeat) mic.start()
        }, 500)
    }
    mic.onerror = (e) => {
      if (repeat && e.error !== 'no-speech') {
        error('Microphone · ' + e.error)
        talk(false)
      }
    }
    mic.start()
    return () => {
      repeat = false
      clearTimeout(timeout)
      mic.abort()
    }
  }, [voice, busy, speaker])
  function switchThread(i: number) {
    const all = [...s.threads, { title: s.thread, messages: s.messages }]
    patch({
      threads: all.filter((_, n) => i !== n),
      thread: all[i]?.title || 'Chat ' + (all.length + 1),
      messages: all[i]?.messages || [],
    })
  }
  return (
    <section className="chat">
      <div className="between">
        <div className="coachName">
          <Orb
            mode={
              busy
                ? 'thinking'
                : speaker
                  ? 'speaking'
                  : voice || typing
                    ? 'listening'
                    : 'idle'
            }
          />
          <div>
            <h2>{s.name}</h2>
            <small>
              {busy
                ? 'Thinking…'
                : speaker
                  ? 'Speaking…'
                  : voice
                    ? 'Listening…'
                    : connected
                      ? s.prefs.provider
                      : 'Offline coach'}
            </small>
          </div>
        </div>
        <div className="inline">
          <button
            className="icon"
            aria-pressed={incognito}
            disabled={busy}
            aria-label="Temporary chat"
            onClick={() => {
              hide(!incognito)
              temp([])
            }}
          >
            <Shield />
          </button>
          <button
            aria-label="Coach personality"
            className="icon"
            onClick={settings}
          >
            <SlidersHorizontal />
          </button>
        </div>
      </div>
      <div className="inline">
        {incognito ? (
          <small>
            Temporary · no saves or actions.{' '}
            {connected ? 'Messages still go to ' + s.prefs.provider + '.' : ''}
          </small>
        ) : (
          <select
            aria-label="Conversation"
            disabled={busy}
            value={s.threads.length}
            onChange={(e) => switchThread(+e.target.value)}
          >
            {[...s.threads, { title: s.thread }].map((t, i) => (
              <option key={i} value={i}>
                {t.title}
              </option>
            ))}
            <option value={-1}>+ New conversation</option>
          </select>
        )}
        <button className="link" onClick={() => open('Coach studio')}>
          Studio
        </button>
      </div>
      <div className="log" role="log" ref={log}>
        <p>{incognito ? 'What’s on your mind?' : advice(s, main)}</p>
        {messages.map((m, i) => (
          <div key={i} className={'bubble ' + m.role}>
            <p>{m.content}</p>
            <div className="inline">
              {!incognito && (
                <button
                  aria-label={'Branch after message ' + (i + 1)}
                  disabled={busy}
                  onClick={() =>
                    patch({
                      threads: [...s.threads, { title: s.thread, messages }],
                      thread:
                        'Branch ' +
                        (s.threads.length + 1) +
                        ' · ' +
                        m.content.slice(0, 22),
                      messages: messages.slice(0, i + 1),
                    })
                  }
                >
                  <GitBranch size={14} />
                  Branch
                </button>
              )}
              {m.why && (
                <details>
                  <summary>Why?</summary>
                  {m.why}
                </details>
              )}
            </div>
          </div>
        ))}
        {busy && <p>…</p>}
      </div>
      {hint && <small>{hint}</small>}
      <div className="actions">
        {!incognito && main && (
          <button className="primary" onClick={() => focus(main, true)}>
            Focus · {lengthOf(main, recommend(s))} min
          </button>
        )}
        <button
          className="secondary"
          disabled={busy}
          onClick={() => send('What’s next?')}
        >
          What’s next?
        </button>
        {speaker && <button onClick={silence}>Interrupt</button>}
        <button
          className="icon"
          aria-label={voice ? 'Stop voice' : 'Start voice'}
          aria-pressed={voice}
          onClick={() => {
            if (
              !voice &&
              !confirm(
                'Start hands-free voice? Your device speech service may process audio online. Tap the mic again to stop.',
              )
            )
              return
            silence()
            error('')
            talk(!voice)
          }}
        >
          {voice ? <MicOff /> : <Mic />}
        </button>
      </div>
      <CoachInput name={s.name} send={send} disabled={busy} listen={type} />
    </section>
  )
}
export function Studio({ s, patch }: Shared) {
  const p = s.prefs
  const set = (prefs: Partial<typeof p>) => patch({ prefs: { ...p, ...prefs } })
  return (
    <div className="fields">
      <label>
        Coaching mode
        <select value={p.mode} onChange={(e) => set({ mode: e.target.value })}>
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={p.challenge}
          onChange={() => set({ challenge: !p.challenge })}
        />
        Challenge excuses and unrealistic plans
      </label>
      <label>
        Voice
        <input
          list="voices"
          placeholder="System default"
          value={p.voice}
          onChange={(e) => set({ voice: e.target.value })}
        />
      </label>
      <datalist id="voices">
        {(window.speechSynthesis?.getVoices().map((v) => v.name) ?? [])
          .concat(native('voices')?.split('|') ?? [])
          .map((v, i) => (
            <option key={i}>{v}</option>
          ))}
      </datalist>
      <label>
        Speaking rate · {p.speed}×
        <input
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={p.speed}
          onChange={(e) => set({ speed: +e.target.value })}
        />
      </label>
      <label>
        Orb hue
        <input
          type="range"
          max="360"
          value={p.orb}
          onChange={(e) => set({ orb: +e.target.value })}
        />
      </label>
      <label>
        Custom instructions
        <textarea
          value={p.instructions}
          onChange={(e) => set({ instructions: e.target.value })}
        />
      </label>
      <details>
        <summary>Preview model instructions</summary>
        <p>{system(s)}</p>
      </details>
      <small>
        Try “Set theme to Forest”, “Set empathy to 80”, “Add task Read at
        18:00”, “Buy bread and milk”, “Spent 12 on lunch”, “I drank 250 ml
        water”, or “Remember my city is Pune”. Local actions are disabled in
        temporary chats.
      </small>
    </div>
  )
}
export function Models({
  s,
  patch,
  apiKey,
  setKey,
  retry,
}: Shared & {
  apiKey: string
  setKey: (v: string) => void
  retry: (text: string) => void
}) {
  const p = s.prefs
  const set = (prefs: Partial<typeof p>) => patch({ prefs: { ...p, ...prefs } })
  const r = route(p)
  return (
    <div className="fields">
      <label>
        Provider
        <select
          value={p.provider}
          onChange={(e) => {
            setKey('')
            set({
              provider: e.target.value,
              endpoint: '',
              model: '',
              small: '',
              inputPrice: 0,
              outputPrice: 0,
            })
          }}
        >
          {Object.keys(services).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {['Custom', 'Ollama'].includes(p.provider) && (
        <label>
          Chat completions URL
          <input
            value={p.endpoint}
            placeholder={r.url || 'https://…/v1/chat/completions'}
            onChange={(e) => {
              setKey('')
              set({ endpoint: e.target.value })
            }}
          />
        </label>
      )}
      <small>
        {r.url} · Servers must allow browser requests. Use HTTPS or loopback
        HTTP.
      </small>
      <label>
        Provider key · session only
        <input
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(e) => setKey(e.target.value.trim())}
        />
      </label>
      <label>
        Chat model
        <input
          placeholder={r.model}
          value={p.model}
          onChange={(e) => set({ model: e.target.value })}
        />
      </label>
      <label>
        Summary model
        <input
          placeholder={route(p, true).model}
          value={p.small}
          onChange={(e) => set({ small: e.target.value })}
        />
      </label>
      <div className="pair">
        {(['inputPrice', 'outputPrice'] as const).map((k) => (
          <label key={k}>
            {k === 'inputPrice' ? 'Input' : 'Output'} $/M tokens
            <input
              type="number"
              min="0"
              value={p[k]}
              onChange={(e) => set({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <label className="switch">
        <input
          type="checkbox"
          checked={p.context}
          onChange={() => set({ context: !p.context })}
        />
        Include up to five approved memories and six recent messages
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={p.queue}
          onChange={() => set({ queue: !p.queue })}
        />
        Save failed messages for manual retry
      </label>
      <button
        className="secondary"
        onClick={() => {
          setKey('')
          set({ provider: 'Groq', model: '', small: '', endpoint: '' })
        }}
      >
        Return to offline coaching
      </button>
      <h3>Requests · {s.usage.length}</h3>
      <small>
        {s.usage.reduce((n, u) => n + u.input + u.output, 0)} tokens ·{' '}
        {s.usage.filter((u) => u.status === 429).length} rate limits · $
        {s.usage.reduce((n, u) => n + u.cost, 0).toFixed(5)} estimated from
        entered prices
      </small>
      {s.usage.slice(-5).map((u, i) => (
        <small key={i}>
          {u.day} · {u.provider} · {u.model} · {u.input + u.output} tokens ·{' '}
          {u.status || 'Offline'}
        </small>
      ))}
      <h3>Queue · {s.queue.length}</h3>
      {s.queue.map((item) => (
        <div key={item.id}>
          <p>{item.text}</p>
          <button
            className="link"
            disabled={!enabled(s, apiKey)}
            onClick={() => {
              if (confirm('Send this message to ' + p.provider + ' now?')) {
                patch({ queue: s.queue.filter((q) => q.id !== item.id) })
                retry(item.text)
              }
            }}
          >
            Retry with {p.provider}
          </button>{' '}
          <button
            onClick={() =>
              patch({ queue: s.queue.filter((q) => q.id !== item.id) })
            }
          >
            Discard
          </button>
        </div>
      ))}
    </div>
  )
}
