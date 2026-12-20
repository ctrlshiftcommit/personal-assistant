import { migrate } from './schema.ts'
import type { Data } from './model.ts'
const encode = (value: string) => new TextEncoder().encode(value)
async function backupKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    'raw',
    encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function encrypt(data: Data, password: string) {
  if (password.length < 10) throw Error('Use at least 10 characters')
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await backupKey(password, salt),
    encode(JSON.stringify(data)),
  )
  return new Blob(['LUMA1', salt, iv, ciphertext], {
    type: 'application/octet-stream',
  })
}
export async function decrypt(file: Blob, password: string) {
  if (file.size > 12000000 || (await file.slice(0, 5).text()) !== 'LUMA1')
    throw Error('Invalid backup')
  const raw = new Uint8Array(await file.arrayBuffer())
  const text = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: raw.slice(21, 33) },
    await backupKey(password, raw.slice(5, 21)),
    raw.slice(33),
  )
  return migrate(JSON.parse(new TextDecoder().decode(text)))
}
