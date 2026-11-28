import { safeStorage } from 'electron'
import type { AIProviderId, ProviderStatus } from '@shared/types'
import { AI_PROVIDERS } from '@shared/types'
import { AI_TASKS, DEFAULT_TASK_MODELS, effectiveTaskModels, isModelFamily, type TaskModels } from '@shared/models'
import { getDb } from '../db/database'

/**
 * The model Test Connection uses to check a key: the family's cheapest recommended model.
 * Real work uses the per-task models (see @shared/models); custom endpoints use this for everything.
 */
export const DEFAULT_MODELS: Record<AIProviderId, string> = {
  anthropic: DEFAULT_TASK_MODELS.anthropic.extraction,
  google: DEFAULT_TASK_MODELS.google.extraction,
  openai: DEFAULT_TASK_MODELS.openai.extraction,
  custom: ''
}

interface ProviderRow {
  provider: AIProviderId
  api_key_enc: Buffer | null
  key_hint: string | null
  model: string
  base_url: string | null
  verified_at: string | null
  task_models_json: string | null
}

/** The tasks the user changed; entries equal to the recommended model don't count as changes. */
function parseOverrides(provider: AIProviderId, raw: string | null | undefined): Partial<TaskModels> {
  if (!raw || !isModelFamily(provider)) return {}
  try {
    const v = JSON.parse(raw) as Record<string, unknown>
    const out: Partial<TaskModels> = {}
    for (const task of AI_TASKS) {
      const m = typeof v[task] === 'string' ? (v[task] as string).trim() : ''
      if (m && m !== DEFAULT_TASK_MODELS[provider][task]) out[task] = m
    }
    return out
  } catch {
    return {}
  }
}

export class EncryptionUnavailableError extends Error {
  constructor() {
    super('OS-level encryption is unavailable, so API keys cannot be stored securely.')
  }
}

export function isEncryptionAvailable(): Promise<boolean> {
  return safeStorage.isAsyncEncryptionAvailable()
}

function getRow(provider: AIProviderId): ProviderRow | undefined {
  return getDb().prepare('SELECT * FROM ai_providers WHERE provider = ?').get(provider) as
    | ProviderRow
    | undefined
}

export function getProviderStatus(provider: AIProviderId): ProviderStatus {
  const row = getRow(provider)
  return {
    provider,
    hasKey: Boolean(row?.api_key_enc && row.api_key_enc.length > 0),
    keyHint: row?.key_hint ?? null,
    model: row?.model ?? DEFAULT_MODELS[provider],
    baseURL: row?.base_url ?? null,
    verifiedAt: row?.verified_at ?? null,
    taskModels: isModelFamily(provider) ? effectiveTaskModels(provider, parseOverrides(provider, row?.task_models_json)) : null,
    taskOverrides: parseOverrides(provider, row?.task_models_json)
  }
}

/**
 * Saves the tasks the user changed. Entries equal to the recommended model are dropped, so a
 * later change to the recommended defaults reaches everyone who never customized that task.
 */
export function saveTaskModels(provider: AIProviderId, overrides: Partial<TaskModels> | null): void {
  if (!isModelFamily(provider)) return
  const kept: Partial<TaskModels> = {}
  for (const task of AI_TASKS) {
    const v = overrides?.[task]?.trim()
    if (v && v !== DEFAULT_TASK_MODELS[provider][task]) kept[task] = v
  }
  const json = Object.keys(kept).length ? JSON.stringify(kept) : null
  getDb()
    .prepare(
      `INSERT INTO ai_providers (provider, model, task_models_json, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(provider) DO UPDATE SET task_models_json = excluded.task_models_json, updated_at = CURRENT_TIMESTAMP`
    )
    .run(provider, DEFAULT_MODELS[provider], json)
}

export function listProviderStatuses(): ProviderStatus[] {
  return AI_PROVIDERS.map(getProviderStatus)
}

/** Decrypts a stored key. Only call from code paths that immediately hand it to an AI SDK client. */
export async function readApiKey(provider: AIProviderId): Promise<string | null> {
  const row = getRow(provider)
  if (!row?.api_key_enc || row.api_key_enc.length === 0) return null
  if (!(await isEncryptionAvailable())) throw new EncryptionUnavailableError()
  const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(row.api_key_enc)
  if (shouldReEncrypt) {
    const fresh = await safeStorage.encryptStringAsync(result)
    getDb().prepare('UPDATE ai_providers SET api_key_enc = ? WHERE provider = ?').run(fresh, provider)
  }
  return result
}

export interface SaveProviderArgs {
  provider: AIProviderId
  apiKey?: string
  model: string
  baseURL: string | null
  verified: boolean
}

export async function saveProvider(args: SaveProviderArgs): Promise<void> {
  const existing = getRow(args.provider)
  let enc = existing?.api_key_enc ?? null
  let hint = existing?.key_hint ?? null
  if (args.apiKey !== undefined) {
    if (!(await isEncryptionAvailable())) throw new EncryptionUnavailableError()
    enc = await safeStorage.encryptStringAsync(args.apiKey)
    hint = args.apiKey.length >= 8 ? args.apiKey.slice(-4) : null
  }
  getDb()
    .prepare(
      `INSERT INTO ai_providers (provider, api_key_enc, key_hint, model, base_url, verified_at, updated_at)
       VALUES (@provider, @enc, @hint, @model, @baseURL, @verifiedAt, CURRENT_TIMESTAMP)
       ON CONFLICT(provider) DO UPDATE SET
         api_key_enc = excluded.api_key_enc,
         key_hint = excluded.key_hint,
         model = excluded.model,
         base_url = excluded.base_url,
         verified_at = excluded.verified_at,
         updated_at = CURRENT_TIMESTAMP`
    )
    .run({
      provider: args.provider,
      enc,
      hint,
      model: args.model,
      baseURL: args.baseURL,
      verifiedAt: args.verified ? new Date().toISOString() : null
    })
}

export function markVerified(provider: AIProviderId): void {
  getDb()
    .prepare('UPDATE ai_providers SET verified_at = ? WHERE provider = ?')
    .run(new Date().toISOString(), provider)
}

export function removeKey(provider: AIProviderId): void {
  getDb()
    .prepare(
      'UPDATE ai_providers SET api_key_enc = NULL, key_hint = NULL, verified_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE provider = ?'
    )
    .run(provider)
}
