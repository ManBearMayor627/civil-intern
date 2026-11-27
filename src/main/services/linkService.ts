import { shell } from 'electron'

/** REQ-SYS-06/07: only http(s) URLs may be handed to the OS browser. */
export function isSafeExternalUrl(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 4096) return false
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return false
  }
  return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.length > 0
}

export async function openExternalSafely(raw: string): Promise<{ opened: boolean; reason?: string }> {
  if (!isSafeExternalUrl(raw)) {
    return { opened: false, reason: 'This link was blocked because it doesn’t start with http:// or https://.' }
  }
  await shell.openExternal(new URL(raw.trim()).toString())
  return { opened: true }
}
