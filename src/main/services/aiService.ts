/**
 * The single, provider-agnostic AI entry point (see CLAUDE.md). Feature code asks this
 * module for a model; it never imports a provider package directly. Main process only.
 */
import { createHash } from 'node:crypto'
import { APICallError, RetryError, generateText, type LanguageModel } from 'ai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAI } from '@ai-sdk/openai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type {
  AIConfigSnapshot,
  AIErrorCode,
  AIProviderId,
  AppError,
  ProviderInput,
  TestConnectionResult
} from '@shared/types'
import * as keyStore from './keyStore'
import { getActiveProvider, setActiveProvider } from './settingsService'

const PROVIDER_LABEL: Record<AIProviderId, string> = {
  anthropic: 'Anthropic',
  google: 'Google Gemini',
  openai: 'OpenAI',
  custom: 'the custom endpoint'
}

/** Error carrying a human-readable, key-free message for the renderer. */
export class AIServiceError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    message: string
  ) {
    super(message)
  }
  toAppError(): AppError {
    return { code: this.code, message: this.message }
  }
}

interface ResolvedConfig {
  provider: AIProviderId
  apiKey: string
  model: string
  baseURL: string | null
}

export function createModel(cfg: ResolvedConfig): LanguageModel {
  switch (cfg.provider) {
    case 'anthropic':
      return createAnthropic({ apiKey: cfg.apiKey })(cfg.model)
    case 'google':
      return createGoogleGenerativeAI({ apiKey: cfg.apiKey })(cfg.model)
    case 'openai':
      return createOpenAI({ apiKey: cfg.apiKey })(cfg.model)
    case 'custom':
      if (!cfg.baseURL) throw new AIServiceError('invalid_base_url', 'The custom endpoint needs a base URL.')
      return createOpenAICompatible({ name: 'custom', baseURL: cfg.baseURL, apiKey: cfg.apiKey })(cfg.model)
  }
}

/** Returns a model for the active provider, for use by later feature milestones. */
export async function getActiveModel(): Promise<{ provider: AIProviderId; model: LanguageModel }> {
  const provider = getActiveProvider()
  if (!provider) throw new AIServiceError('missing_key', 'No AI provider is set up yet. Add one in Settings.')
  const status = keyStore.getProviderStatus(provider)
  const apiKey = await keyStore.readApiKey(provider)
  if (!apiKey) {
    throw new AIServiceError('missing_key', `No API key is saved for ${PROVIDER_LABEL[provider]}. Add one in Settings.`)
  }
  return { provider, model: createModel({ provider, apiKey, model: status.model, baseURL: status.baseURL }) }
}

/** Whether the provider can run live web search (REQ-DISC-04). Custom endpoints cannot. */
export function supportsWebSearch(provider: AIProviderId): boolean {
  return provider !== 'custom'
}

// --- Configuration & verification -------------------------------------------------

/**
 * Fingerprints of configurations that passed Test Connection but are not yet saved.
 * Held in memory only, as a one-way hash, so the raw key is never persisted unencrypted.
 */
const pendingVerified = new Map<AIProviderId, string>()

function fingerprint(cfg: ResolvedConfig): string {
  return createHash('sha256')
    .update([cfg.provider, cfg.apiKey, cfg.model, cfg.baseURL ?? ''].join('\u0000'))
    .digest('hex')
}

async function resolve(input: ProviderInput): Promise<ResolvedConfig> {
  const apiKey = input.apiKey ?? (await keyStore.readApiKey(input.provider))
  if (!apiKey) {
    throw new AIServiceError('missing_key', `Paste an API key for ${PROVIDER_LABEL[input.provider]} first.`)
  }
  return {
    provider: input.provider,
    apiKey,
    model: input.model,
    baseURL: input.provider === 'custom' ? (input.baseURL ?? null) : null
  }
}

export async function getConfigSnapshot(): Promise<AIConfigSnapshot> {
  const providers = keyStore.listProviderStatuses()
  const activeProvider = getActiveProvider()
  const active = providers.find((p) => p.provider === activeProvider)
  return {
    activeProvider,
    providers,
    isReady: Boolean(active?.hasKey && active.verifiedAt),
    encryptionAvailable: await keyStore.isEncryptionAvailable()
  }
}

export async function testConnection(input: ProviderInput): Promise<TestConnectionResult> {
  const cfg = await resolve(input)
  const started = Date.now()
  try {
    await generateText({
      model: createModel(cfg),
      prompt: 'Reply with the single word: ok',
      maxOutputTokens: 64,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(30_000)
    })
  } catch (err) {
    throw toAIServiceError(err, cfg.provider)
  }

  const stored = keyStore.getProviderStatus(cfg.provider)
  const matchesStored =
    input.apiKey === undefined && stored.hasKey && stored.model === cfg.model && (stored.baseURL ?? null) === cfg.baseURL
  if (matchesStored) keyStore.markVerified(cfg.provider)
  else pendingVerified.set(cfg.provider, fingerprint(cfg))

  return { provider: cfg.provider, model: cfg.model, latencyMs: Date.now() - started }
}

export async function saveProvider(input: ProviderInput): Promise<AIConfigSnapshot> {
  if (!(await keyStore.isEncryptionAvailable())) {
    throw new AIServiceError(
      'encryption_unavailable',
      'Your operating system’s secure storage is unavailable, so the key was not saved.'
    )
  }
  const cfg = await resolve(input)
  const stored = keyStore.getProviderStatus(cfg.provider)
  const unchanged =
    input.apiKey === undefined && stored.model === cfg.model && (stored.baseURL ?? null) === cfg.baseURL
  const verified =
    pendingVerified.get(cfg.provider) === fingerprint(cfg) || (unchanged && stored.verifiedAt !== null)

  await keyStore.saveProvider({
    provider: cfg.provider,
    apiKey: input.apiKey,
    model: cfg.model,
    baseURL: cfg.baseURL,
    verified
  })
  pendingVerified.delete(cfg.provider)
  if (!getActiveProvider()) setActiveProvider(cfg.provider)
  return getConfigSnapshot()
}

export async function removeKey(provider: AIProviderId): Promise<AIConfigSnapshot> {
  keyStore.removeKey(provider)
  pendingVerified.delete(provider)
  return getConfigSnapshot()
}

export async function switchActiveProvider(provider: AIProviderId): Promise<AIConfigSnapshot> {
  setActiveProvider(provider)
  return getConfigSnapshot()
}

// --- Error mapping (REQ-AI-05) -----------------------------------------------------

/**
 * Converts any SDK/network error into a fixed, human-readable message. Provider error
 * bodies are inspected for classification only and never forwarded, because some
 * providers echo part of the submitted key back in their error text.
 */
export function toAIServiceError(err: unknown, provider: AIProviderId): AIServiceError {
  if (err instanceof AIServiceError) return err
  const name = PROVIDER_LABEL[provider]
  const Name = name.charAt(0).toUpperCase() + name.slice(1)
  const inner = RetryError.isInstance(err) ? err.lastError : err

  // The SDK wraps failed fetches as an APICallError with no HTTP status.
  if (APICallError.isInstance(inner) && inner.statusCode === undefined) {
    return networkError(provider, name)
  }

  if (APICallError.isInstance(inner)) {
    const status = inner.statusCode ?? 0
    const body = (inner.responseBody ?? '').toLowerCase()
    const quota = /insufficient_quota|quota|credit balance|billing|resource_exhausted|exceeded your current/.test(body)

    if (status === 401 || /invalid[ _-]?api[ _-]?key|api key not valid|invalid x-api-key|authentication/.test(body)) {
      return new AIServiceError('invalid_key', `${Name} rejected this API key. Check that it was copied completely and hasn’t been revoked or expired.`)
    }
    if (quota && (status === 429 || status === 400 || status === 402 || status === 403)) {
      return new AIServiceError('quota_exceeded', `The ${name} account for this key is out of credit or has hit its spend cap. Add billing credit or raise the monthly limit, then try again.`)
    }
    if (status === 429) {
      return new AIServiceError('rate_limited', `${Name} is rate-limiting requests right now. Wait a minute and try again.`)
    }
    if (status === 403) {
      return new AIServiceError('permission_denied', `This key doesn’t have permission to use that model or API on ${name}.`)
    }
    if (status === 404 || /model.*(not found|does not exist|not_found)|unknown model/.test(body)) {
      return new AIServiceError('model_not_found', `${Name} doesn’t recognize that model ID. Check the spelling or pick another model.`)
    }
    if (status >= 500) {
      return new AIServiceError('provider_unavailable', `${Name} is having trouble right now (server error ${status}). Try again shortly.`)
    }
    if (status === 400) {
      return new AIServiceError('bad_request', `${Name} couldn’t process the test request. Check the model ID${provider === 'custom' ? ' and base URL' : ''}.`)
    }
    return new AIServiceError('unknown', `${Name} returned an unexpected error (status ${status || 'unknown'}).`)
  }

  if (isNetworkError(inner)) return networkError(provider, name)
  return new AIServiceError('unknown', `Something went wrong talking to ${name}. Please try again.`)
}

function networkError(provider: AIProviderId, name: string): AIServiceError {
  return new AIServiceError(
    'network',
    provider === 'custom'
      ? 'Couldn’t reach the custom endpoint. Check the base URL and that the server is running.'
      : `Couldn’t reach ${name}. Check your internet connection and try again.`
  )
}

function isNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return true
  const code = (err as { cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code
  if (code && /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|UND_ERR/.test(code)) return true
  return /fetch failed|network|socket/i.test(err.message)
}
