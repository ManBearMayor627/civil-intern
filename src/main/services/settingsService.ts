import type { Accent, AppSettings, AIProviderId } from '@shared/types'
import { ACCENTS, AI_PROVIDERS } from '@shared/types'
import { getDb } from '../db/database'

const DEFAULTS: AppSettings = { theme: 'dark', textScale: 100, accent: 'pine' }

export function readRaw(key: string): string | undefined {
  const row = getDb().prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  return row?.value
}

export function writeRaw(key: string, value: string): void {
  getDb()
    .prepare(
      'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, value)
}

export function getSettings(): AppSettings {
  const theme = readRaw('theme')
  const scale = Number(readRaw('textScale'))
  return {
    theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : DEFAULTS.theme,
    textScale: scale === 115 || scale === 125 || scale === 100 ? scale : DEFAULTS.textScale,
    accent: (ACCENTS as readonly string[]).includes(readRaw('accent') ?? '') ? (readRaw('accent') as Accent) : DEFAULTS.accent
  }
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const tx = getDb().transaction(() => {
    if (patch.theme !== undefined) writeRaw('theme', patch.theme)
    if (patch.textScale !== undefined) writeRaw('textScale', String(patch.textScale))
    if (patch.accent !== undefined) writeRaw('accent', patch.accent)
  })
  tx()
  return getSettings()
}

export function getActiveProvider(): AIProviderId | null {
  const v = readRaw('activeProvider')
  return (AI_PROVIDERS as readonly string[]).includes(v ?? '') ? (v as AIProviderId) : null
}

export function setActiveProvider(provider: AIProviderId): void {
  writeRaw('activeProvider', provider)
}
