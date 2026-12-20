declare global {
  interface Window {
    Luma?: { call: (action: string, data: string) => string }
    lumaDevice?: (event: { kind: string; text: string }) => void
  }
}
export function native(action: string, data: unknown = {}) {
  return window.Luma?.call(action, JSON.stringify(data))
}
