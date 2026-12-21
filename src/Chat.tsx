import { Connection, PromptPreview } from './Setup'
import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, Mic, MicOff, GitBranch, Shield } from './icons'
import {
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
  route,
  command,
  modelSetting,
  enabled,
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
    const name = text.endsWith('?') ? undefined : rename(text)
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
    // Connected conversation takes precedence over pattern matching. Only explicit
    // device commands and renames bypass the model.
    const local =
      incognito || (connected && !text.startsWith('/'))
        ? undefined
        : command(s, text.replace(/^\//, ''), today)
    let source = 'On device',
      failed = false
    const contextItems = context(s, incognito)
    const endpoint = route(s.prefs).url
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
    } else if (connected && !text.startsWith('/')) {
      source = s.prefs.provider + ' · ' + route(s.prefs).model
      const result = await request(
        s,
        apiKey,
        text,
        controller.signal,
        main,
        incognito,
        false,
        incognito || s.prefs.history
          ? messages.filter((m, i) => {
              const reply = m.role === 'assistant' ? m : messages[i + 1]
              return (
                reply?.source === source &&
                !reply.failed &&
                reply.endpoint === endpoint
              )
            })
          : [],
      )
      clearTimeout(timeout)
      if (active.current !== controller) return
      failed = result.failed
      answer = result.answer
      if (!incognito) {
        const current = latest.current
        const changes: Partial<Data> = {
          usage: [...current.usage, result.usage],
        }
        const proposal = modelSetting(current, answer, today)
        if (proposal) {
          source = 'On device'
          if (confirm(proposal.reply)) {
            Object.assign(changes, proposal.change)
            answer = 'Saved. ' + proposal.reply.replace(/\?$/, '.')
          } else answer = 'Cancelled. Nothing was saved.'
        }
        if (!proposal && /^LUMA_/.test(answer)) {
          source = 'On device'
          answer =
            'I couldn’t validate that change against your settings and schedule. Nothing was saved.'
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
      failed = true
      answer = connected
        ? 'Unknown device command. Remove the slash to ask your model.'
        : 'AI is disconnected. Connect a model to chat, or use a command like “Add task Read at 18:00”.'
      why = 'No message was sent to a provider.'
    }
    clearTimeout(timeout)
    save([
      ...history,
      {
        role: 'assistant',
        content: answer,
        date: today,
        why,
        source,
        failed,
        endpoint: source === 'On device' ? undefined : endpoint,
      },
    ])
    wait(false)
    if (failed) talk(false)
    else speak(answer)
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
                      ? s.prefs.provider + ' · ' + route(s.prefs).model
                      : 'Planner only'}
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
        {!connected && !messages.length && (
          <div className="emptyChat">
            <h3>Connect an AI model</h3>
            <p>Only local planner commands work offline.</p>
            <button className="primary" onClick={() => open('Models & usage')}>
              Connect AI
            </button>
          </div>
        )}
        {connected && !messages.length && (
          <div className="emptyChat">
            <Orb />
            <h2>{incognito ? 'Temporary chat' : 'Ask ' + s.name}</h2>
            <small>
              {incognito
                ? 'This conversation disappears when you leave.'
                : s.prefs.mode + ' · ' + s.prefs.provider}
            </small>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={'bubble ' + m.role}>
            <p>{m.content}</p>
            <div className="inline">
              {m.source && (
                <small>
                  {m.failed ? 'Request failed · ' : ''}
                  {m.source}
                </small>
              )}
              {m.failed &&
                connected &&
                i === messages.length - 1 &&
                messages[i - 1]?.role === 'user' && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => send(messages[i - 1].content)}
                  >
                    Retry
                  </button>
                )}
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
      {!connected && !!messages.length && (
        <button className="link" onClick={() => open('Models & usage')}>
          Connect AI <span>· Local commands only</span>
        </button>
      )}
      <div className="actions">
        {!incognito && main && (
          <button className="primary" onClick={() => focus(main, true)}>
            Focus · {lengthOf(main, recommend(s))} min
          </button>
        )}
        {connected && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => send('What’s next?')}
          >
            What’s next?
          </button>
        )}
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
      <CoachInput
        name={s.name}
        offline={!connected}
        send={send}
        disabled={busy}
        listen={type}
      />
    </section>
  )
}
export function Studio({
  s,
  patch,
  main,
  apiKey,
}: Shared & { main?: Task; apiKey: string }) {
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
      <PromptPreview {...{ s, patch, main, apiKey }} />
      <small>
        Start a command with / to keep it on your device, for example “/add task
        Read at 18:00”. Temporary chats disable actions.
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
  return (
    <div className="fields">
      <strong>
        {apiKey
          ? 'Active · ' + p.provider + ' / ' + route(p).model
          : 'Planner only · AI disconnected'}
      </strong>
      <Connection
        s={s}
        apiKey={apiKey}
        apply={(prefs, credential, usage) => {
          setKey(credential)
          patch({
            prefs: {
              ...p,
              provider: prefs.provider,
              endpoint: prefs.endpoint,
              model: prefs.model,
              small: prefs.small,
              inputPrice: prefs.inputPrice,
              outputPrice: prefs.outputPrice,
            },
            usage: [...s.usage, ...usage],
          })
        }}
      />
      <details>
        <summary>Conversation privacy</summary>
        <div className="fields">
          <small>
            Regular messages include your names, mode, instructions, rules and
            next task. Temporary chats omit personal context and saved history.
          </small>
          <label className="switch">
            <input
              type="checkbox"
              checked={p.history}
              onChange={() => set({ history: !p.history })}
            />
            Use the last ten messages with this model
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={p.context}
              onChange={() => set({ context: !p.context })}
            />
            Include up to five approved memories
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={p.queue}
              onChange={() => set({ queue: !p.queue })}
            />
            Save failed messages for manual retry
          </label>
        </div>
      </details>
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
