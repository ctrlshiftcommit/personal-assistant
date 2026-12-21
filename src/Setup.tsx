import { useEffect, useRef, useState } from 'react'
import { type Data, type Task } from './model'
import { modes, type Prefs, type Usage } from './schema'
import { route, services, request, system } from './intelligence'
import { behavior, level, levels, traits } from './prompt'
import {
  onAndroid,
  remember,
  savedKey,
  noKey,
  validateEndpoint,
} from './transport'
import { ArrowRight, Check, ChevronLeft, Mark } from './icons'

export function Tone({
  s,
  patch,
}: {
  s: Data
  patch: (p: Partial<Data>) => void
}) {
  return (
    <div className="tone">
      {traits.map((k) => {
        const step = level(s.personality[k])
        return (
          <label key={k}>
            <span className="between">
              <strong>{k}</strong>
              <span>{levels[step]}</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={25}
              aria-label={k}
              aria-valuetext={levels[step]}
              value={step * 25}
              onChange={(e) =>
                patch({
                  personality: { ...s.personality, [k]: +e.target.value },
                })
              }
            />
            <small>{behavior(k, s.personality[k])}</small>
          </label>
        )
      })}
    </div>
  )
}

export function PromptPreview({
  s,
  main,
  apiKey,
  patch,
}: {
  s: Data
  main?: Task
  apiKey: string
  patch: (p: Partial<Data>) => void
}) {
  const [preview, show] = useState('')
  const [busy, wait] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const test = async () => {
    const control = (active.current = new AbortController())
    show('')
    wait(true)
    const timer = setTimeout(() => control.abort(), 40000)
    const response = await request(
      s,
      apiKey,
      'I am behind on my work. What could I do in the next ten minutes?',
      control.signal,
      main,
    )
    clearTimeout(timer)
    if (!control.signal.aborted) patch({ usage: [...s.usage, response.usage] })
    show(response.answer)
    wait(false)
  }
  return (
    <>
      <details>
        <summary>View system prompt</summary>
        <small>
          Built for the next regular message. Recent messages are handled
          separately according to your privacy settings.
        </small>
        <pre className="prompt">{system(s, main)}</pre>
      </details>
      {apiKey ? (
        <div className="fields">
          <small>
            Send the prompt above and “I am behind on my work. What could I do
            in the next ten minutes?” to {s.prefs.provider}. Normal usage
            charges apply.
          </small>
          <button className="secondary" disabled={busy} onClick={test}>
            {busy ? 'Waiting for model…' : 'Test this tone'}
          </button>
          {preview && <p role="status">{preview}</p>}
        </div>
      ) : (
        <small>Connect a model to test these instructions.</small>
      )}
    </>
  )
}

type ConnectionProps = {
  s: Data
  apiKey: string
  setup?: boolean
  apply: (prefs: Prefs, credential: string, usage: Usage[]) => void
}
export function Connection({
  s,
  apiKey,
  setup = false,
  apply,
}: ConnectionProps) {
  const [p, edit] = useState(s.prefs)
  const [key, type] = useState(apiKey === noKey ? '' : apiKey)
  const [keep, save] = useState(apiKey === savedKey)
  const [busy, wait] = useState(false)
  const [status, tell] = useState('')
  const [verified, verify] = useState(false)
  const [usage, count] = useState<Usage[]>([])
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [],
  )
  const r = route(p)
  const optional = ['Custom', 'Ollama'].includes(p.provider)
  const android = onAndroid()
  const result = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (status) result.current?.scrollIntoView({ block: 'center' })
  }, [status])
  const change = (values: Partial<Prefs>) => {
    edit({ ...p, ...values })
    tell('')
    verify(false)
  }
  const check = async () => {
    try {
      validateEndpoint(r.url)
    } catch {
      tell(
        'Use a full HTTPS endpoint without credentials or query parameters. Localhost can use HTTP.',
      )
      return
    }
    if (!r.model.trim()) {
      tell('Enter a chat model ID.')
      return
    }
    if (!optional && !key) {
      tell('Enter your ' + p.provider + ' API key.')
      return
    }
    const controller = (active.current = new AbortController())
    wait(true)
    tell('')
    const timer = setTimeout(() => controller.abort(), 40000)
    const result = await request(
      { ...s, prefs: p },
      key || noKey,
      'Reply with a brief greeting to confirm the connection.',
      controller.signal,
      undefined,
      true,
      false,
      [],
      true,
    )
    clearTimeout(timer)
    if (active.current !== controller) return
    count((old) => [...old, result.usage])
    wait(false)
    verify(!result.failed)
    tell(result.answer)
  }
  const finish = () => {
    if (key !== savedKey && !remember(p.provider, r.url, keep ? key : '')) {
      verify(false)
      tell(
        'Could not update Android secure storage. Try again or turn off saving.',
      )
      return
    }
    apply(p, key && keep ? savedKey : key || noKey, usage)
    count([])
    verify(false)
    if (keep && key) type(savedKey)
    tell('Connected to ' + r.model + '.')
  }
  const offline = () => {
    if (!remember('', '', '')) {
      tell('Could not remove the device key. Try again.')
      return
    }
    type('')
    verify(false)
    edit(s.prefs)
    apply(s.prefs, '', usage)
    count([])
    tell('Disconnected. Your device key was removed.')
  }
  return (
    <div className="connection">
      <fieldset className="fields" disabled={busy}>
        <label>
          Provider
          <select
            aria-label="Provider"
            value={p.provider}
            onChange={(e) => {
              type('')
              change({
                provider: e.target.value,
                model: '',
                small: '',
                endpoint: '',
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
        {optional && (
          <label>
            Chat completions URL
            <input
              type="url"
              value={p.endpoint}
              placeholder={r.url || 'https://…/v1/chat/completions'}
              onChange={(e) => {
                type('')
                change({ endpoint: e.target.value.trim() })
              }}
            />
          </label>
        )}
        <label>
          Chat model
          <input
            aria-label="Chat model"
            list="modelIDs"
            placeholder={r.model || 'Model ID'}
            value={p.model}
            onChange={(e) => change({ model: e.target.value.trim() })}
          />
        </label>
        <datalist id="modelIDs">
          {services[p.provider as keyof typeof services]
            ?.slice(1)
            .map((v, i) => v && <option key={i} value={v} />)}
        </datalist>
        {key === savedKey ? (
          <div className="between">
            <small>Key saved on this device</small>
            <button
              className="link"
              onClick={() => {
                type('')
                change({})
              }}
            >
              Replace key
            </button>
          </div>
        ) : (
          <label>
            {p.provider} API key{optional ? ' (optional)' : ''}
            <input
              aria-label="API key"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="off"
              type="password"
              value={key}
              placeholder={p.provider === 'Groq' ? 'gsk_…' : 'Paste key'}
              onChange={(e) => {
                type(e.target.value.trim())
                change({})
              }}
            />
          </label>
        )}
        {android && key !== savedKey && (
          <label className="switch">
            <input
              type="checkbox"
              checked={keep}
              onChange={() => save(!keep)}
            />
            Remember key with Android Keystore
          </label>
        )}
        <small>
          {keep && android
            ? 'Only this installation can use the saved key.'
            : 'Unsaved keys expire on reload.'}{' '}
          Backups exclude keys.{' '}
          {p.provider === 'Groq' && 'Create a key at console.groq.com/keys.'}
        </small>
        <details>
          <summary>Model routing &amp; pricing</summary>
          <div className="fields">
            <label>
              Summary model
              <input
                placeholder={route(p, true).model}
                value={p.small}
                onChange={(e) => change({ small: e.target.value.trim() })}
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
                    onChange={(e) =>
                      change({ [k]: Math.max(0, +e.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
            <small>Only the chat model is tested here.</small>
          </div>
        </details>
        <small>
          Testing sends a short greeting request to {p.provider}. It includes no
          personal data from your planner. Provider charges may apply.
        </small>
        {status && (
          <div ref={result} role="status" className="result">
            {verified && (
              <strong>
                <Check size={16} /> {r.model} replied
              </strong>
            )}
            {status}
          </div>
        )}
        {verified ? (
          <button className="primary" onClick={finish}>
            {setup ? 'Start chatting' : 'Save connection'}
            <ArrowRight size={18} />
          </button>
        ) : (
          <button className="primary" onClick={check}>
            {busy ? 'Testing connection…' : 'Test connection'}
            <ArrowRight size={18} />
          </button>
        )}
        {(setup || apiKey) && (
          <button className="link" onClick={offline}>
            {setup ? 'Use planner without AI' : 'Disconnect and forget key'}
          </button>
        )}
        {setup && (
          <small>
            Planner mode supports local commands only. Connect later in
            Settings.
          </small>
        )}
      </fieldset>
    </div>
  )
}

export function Setup({
  s,
  done,
}: {
  s: Data
  done: (next: Data, key: string) => void
}) {
  const [step, go] = useState(0)
  const [draft, set] = useState(s)
  const patch = (values: Partial<Data>) => set((old) => ({ ...old, ...values }))
  const prefs = (values: Partial<Prefs>) =>
    patch({ prefs: { ...draft.prefs, ...values } })
  useEffect(() => {
    window.scrollTo(0, 0)
    window.lumaBack = () => {
      if (!step) return false
      go(step - 1)
      return true
    }
    return () => {
      delete window.lumaBack
    }
  }, [step])
  return (
    <div className={'setup step' + step}>
      <div className="vista">
        <svg
          className="contours"
          viewBox="0 0 440 240"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          {Array.from({ length: 36 }, (_, i) => (
            <path
              key={i}
              stroke="currentColor"
              strokeWidth={i % 6 === 0 ? 1.3 : 0.75}
              opacity={0.12 + 0.43 * Math.sin((i * Math.PI) / 36)}
              d={`M-10 ${115 + i * 4} C95 ${230 + i * 2} 146 ${35 + i * 6} 220 ${108 + i * 3} S347 ${-33 + i * 8} 455 ${16 + i * 3}`}
            />
          ))}
        </svg>
        <div className="brand">
          <Mark size={32} /> Luma
        </div>
      </div>
      <main key={step}>
        <div className="between setupProgress">
          {step > 0 ? (
            <button aria-label="Back" onClick={() => go(step - 1)}>
              <ChevronLeft size={18} /> Back
            </button>
          ) : (
            <span>Getting started</span>
          )}
          <span>0{step + 1} / 03</span>
        </div>
        <div className="steps">
          {[0, 1, 2].map((n) => (
            <span key={n} data-on={n <= step} />
          ))}
        </div>
        <h1>
          {
            ['Let’s get acquainted.', 'How should I help?', 'Connect your AI.'][
              step
            ]
          }
        </h1>
        {step === 0 && (
          <>
            <p>
              {s.named
                ? 'Your existing plan and conversations will stay on this device.'
                : 'Choose a name for your assistant. You can change it anytime.'}
            </p>
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault()
                patch({
                  name: draft.name.trim() || 'Luma',
                  user: draft.user.trim(),
                })
                go(1)
              }}
            >
              <label>
                Your name
                <input
                  maxLength={20}
                  placeholder="Optional"
                  value={draft.user}
                  onChange={(e) => patch({ user: e.target.value })}
                />
              </label>
              <label>
                Assistant name
                <input
                  maxLength={24}
                  placeholder="Luma"
                  value={draft.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </label>
              <button className="primary">
                Continue <ArrowRight size={18} />
              </button>
            </form>
          </>
        )}
        {step === 1 && (
          <div className="fields">
            <label>
              Role for {draft.name}
              <select
                value={draft.prefs.mode}
                onChange={(e) => prefs({ mode: e.target.value })}
              >
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              What should {draft.name} know?
              <textarea
                rows={3}
                placeholder="I work nights. Keep my mornings free."
                value={draft.prefs.instructions}
                onChange={(e) => prefs({ instructions: e.target.value })}
              />
            </label>
            <details>
              <summary>Adjust personality</summary>
              <Tone s={draft} patch={patch} />
            </details>
            <label className="switch">
              <input
                type="checkbox"
                checked={draft.prefs.history}
                onChange={() => prefs({ history: !draft.prefs.history })}
              />
              Include up to 10 recent messages
            </label>
            <label className="switch">
              <input
                type="checkbox"
                checked={draft.prefs.context}
                onChange={() => prefs({ context: !draft.prefs.context })}
              />
              Include approved memories
            </label>
            <small>
              Your provider receives your message, names, instructions, rules
              and next task. Memory sharing adds up to five approved records.
            </small>
            <button className="primary" onClick={() => go(2)}>
              Continue <ArrowRight size={18} />
            </button>
          </div>
        )}
        {step === 2 && (
          <Connection
            s={draft}
            apiKey=""
            setup
            apply={(p, key, usage) =>
              done(
                {
                  ...draft,
                  setupComplete: true,
                  named: true,
                  prefs: p,
                  usage: [...draft.usage, ...usage],
                  tasks: draft.tasks.filter((t) => !t.sample),
                  layout:
                    key && !s.named
                      ? ['Coach', 'Plan', 'Daily review']
                      : draft.layout,
                },
                key,
              )
            }
          />
        )}
      </main>
    </div>
  )
}
