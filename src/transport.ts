import { native } from './native.ts'
import { uid } from './model.ts'

export const savedKey = '\u0000device'
export const noKey = '\u0000anonymous'
export function onAndroid() {
  return typeof window !== 'undefined' && native('transport') === 'native'
}
export function stored(provider: string, url: string) {
  return onAndroid() && native('hasKey', { provider, url }) === 'true'
    ? savedKey
    : ''
}
export function remember(provider: string, url: string, key: string) {
  return !onAndroid() || native('keepKey', { provider, url, key }) === 'true'
}

export function validateEndpoint(url: string) {
  const endpoint = new URL(url)
  if (
    endpoint.username ||
    endpoint.password ||
    endpoint.hash ||
    endpoint.search ||
    url.includes('\\') ||
    !(
      endpoint.protocol === 'https:' ||
      (endpoint.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(endpoint.hostname))
    )
  )
    throw Error('endpoint')
}

export async function complete(
  provider: string,
  url: string,
  credential: string,
  body: object,
  signal: AbortSignal,
) {
  validateEndpoint(url)
  if (signal.aborted) throw Error('cancelled')
  const saved = credential === savedKey
  const key = saved || credential === noKey ? '' : credential
  if (!onAndroid()) {
    if (saved) throw Error('unavailable')
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        ...(key ? { Authorization: 'Bearer ' + key } : {}),
      },
      signal,
      body: JSON.stringify(body),
    })
    return {
      status: response.status,
      body: response.ok ? await response.text() : '',
    }
  }
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const id = uid()
    function cleanup() {
      window.removeEventListener('device', receive)
      signal.removeEventListener('abort', cancel)
    }
    function receive(e: Event) {
      const { kind, text } = (e as CustomEvent).detail
      if (kind !== 'provider') return
      const response = JSON.parse(text)
      if (response.id !== id) return
      cleanup()
      resolve(response)
    }
    function cancel() {
      cleanup()
      native('cancelRequest', { id })
      reject(Error('cancelled'))
    }
    window.addEventListener('device', receive)
    signal.addEventListener('abort', cancel, { once: true })
    if (
      native('complete', { provider, id, url, key, saved, body }) !== 'started'
    ) {
      cleanup()
      reject(Error('unavailable'))
    }
  })
}
