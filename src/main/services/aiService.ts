/**
 * The single, provider-agnostic AI entry point (see CLAUDE.md). Feature code asks this
 * module for a model; it never imports a provider package directly. Main process only.
 */
import { createHash } from 'node:crypto'
import {
  APICallError,
  RetryError,
  generateText,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ToolSet
} from 'ai'
import { z } from 'zod'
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
  SourceLink,
  TestConnectionResult,
  TaskModelTestResult
} from '@shared/types'
import { AI_TASKS, type AITask, type TaskModels } from '@shared/models'
import { logAIError } from './errorLog'
import * as keyStore from './keyStore'
import { resolveRedirectLinks } from './linkCheck'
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

/** The active provider's key plus the model configured for `task` (custom endpoints: their one model). */
async function resolveActive(task: AITask): Promise<ResolvedConfig> {
  const provider = getActiveProvider()
  if (!provider) throw new AIServiceError('missing_key', 'No AI provider is set up yet. Add one in Settings.')
  const status = keyStore.getProviderStatus(provider)
  const apiKey = await keyStore.readApiKey(provider)
  if (!apiKey) {
    throw new AIServiceError('missing_key', `No API key is saved for ${PROVIDER_LABEL[provider]}. Add one in Settings.`)
  }
  const model = status.taskModels ? status.taskModels[task] : status.model
  return { provider, apiKey, model, baseURL: status.baseURL }
}

/** Whether the provider can run live web search (REQ-DISC-04). Custom endpoints cannot. */
export function supportsWebSearch(provider: AIProviderId): boolean {
  return provider !== 'custom'
}

/** Which model answered, recorded alongside saved AI output. */
export interface ModelInfo {
  provider: AIProviderId
  model: string
}

/**
 * Anthropic's newer web search tool (dynamic filtering) only runs on Claude 4.6+ models;
 * older models need the basic version.
 */
function anthropicSearchVersion(model: string): 'new' | 'basic' {
  const m = /claude-(?:opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2})(?!\d))?/.exec(model)
  if (!m) return 'new'
  const major = Number(m[1])
  const minor = Number(m[2] ?? 0)
  return major > 4 || (major === 4 && minor >= 6) ? 'new' : 'basic'
}

function webSearchTools(
  cfg: ResolvedConfig,
  maxUses: number,
  variant: 'new' | 'basic',
  blockedDomains?: string[]
): ToolSet {
  switch (cfg.provider) {
    case 'anthropic': {
      const p = createAnthropic({ apiKey: cfg.apiKey })
      const args = { maxUses, ...(blockedDomains?.length ? { blockedDomains } : {}) }
      return {
        web_search: variant === 'new' ? p.tools.webSearch_20260209(args) : p.tools.webSearch_20250305(args)
      }
    }
    case 'google':
      return { google_search: createGoogleGenerativeAI({ apiKey: cfg.apiKey }).tools.googleSearch({}) }
    case 'openai':
      return { web_search: createOpenAI({ apiKey: cfg.apiKey }).tools.webSearch({}) }
    case 'custom':
      throw webSearchUnavailable()
  }
}

// --- Streaming long calls -----------------------------------------------------------

/*
 * Long AI calls are streamed rather than awaited as one response. Some home routers, ISPs and
 * security tools cut any HTTPS request that has sent no data for ~60 seconds, and a web search
 * (plus the model's thinking) regularly takes longer than that. Streaming keeps bytes flowing:
 * Anthropic sends ping events, and Gemini streams thought summaries when asked to
 * (includeThoughts); without them Gemini is silent until it has finished searching.
 */

interface StreamArgs {
  model: LanguageModel
  system: string
  tools?: ToolSet
  maxOutputTokens: number
  maxRetries: number
  abortSignal: AbortSignal
  input: { prompt: string } | { messages: ModelMessage[] }
}

/** Provider options that make the provider emit data while it works. */
function keepAliveOptions(provider: AIProviderId, withThoughts: boolean) {
  return provider === 'google' && withThoughts
    ? { google: { thinkingConfig: { includeThoughts: true } } }
    : undefined
}

/** Thought summaries count against Gemini's output budget, so give it more room. */
function outputBudget(provider: AIProviderId, base: number): number {
  return provider === 'google' ? base * 3 : base
}

async function streamOnce(provider: AIProviderId, args: StreamArgs, withThoughts: boolean) {
  // The stream's own promises reject with a generic "no output" error; keep the real cause.
  let streamError: unknown
  const { input, ...rest } = args
  const common = {
    ...rest,
    providerOptions: keepAliveOptions(provider, withThoughts),
    onError: ({ error }: { error: unknown }) => {
      streamError ??= error
    }
  }
  const s = 'messages' in input ? streamText({ ...common, messages: input.messages }) : streamText({ ...common, prompt: input.prompt })
  try {
    const [text, steps] = await Promise.all([s.text, s.steps])
    return { text, steps }
  } catch (err) {
    throw streamError ?? err
  }
}

/**
 * Runs a streamed call and returns the final text and steps. If a model rejects the thinking
 * option (an older, non-thinking Gemini), retries once without it.
 */
async function streamCall(provider: AIProviderId, args: StreamArgs) {
  try {
    return await streamOnce(provider, args, true)
  } catch (err) {
    if (provider === 'google' && isBadRequest(err)) return streamOnce(provider, args, false)
    throw err
  }
}

function webSearchUnavailable(): AIServiceError {
  return new AIServiceError(
    'web_search_unavailable',
    'Custom endpoints can’t search the web, so automated discovery isn’t available. Use Manual / Handshake Import instead, or switch to Anthropic, Google or OpenAI in Settings.'
  )
}

/**
 * Free-form research with the provider's live web search tool. Returns the model's notes and
 * every URL the search tool actually returned, which callers use to verify citations.
 */
export async function researchWithWebSearch(opts: {
  system: string
  prompt: string
  maxSearches?: number
  /** Sites the search must skip (Anthropic only; other providers rely on the prompt). */
  blockedDomains?: string[]
}): Promise<ModelInfo & { text: string; sources: SourceLink[] }> {
  const cfg = await resolveActive('research')
  if (!supportsWebSearch(cfg.provider)) throw webSearchUnavailable()

  const run = (variant: 'new' | 'basic') =>
    streamCall(cfg.provider, {
      model: createModel(cfg),
      system: opts.system,
      input: { prompt: opts.prompt },
      tools: webSearchTools(cfg, opts.maxSearches ?? 6, variant, opts.blockedDomains),
      maxOutputTokens: outputBudget(cfg.provider, 8000),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(300_000)
    })

  let result: Awaited<ReturnType<typeof run>>
  const startedAt = Date.now()
  try {
    const variant = cfg.provider === 'anthropic' ? anthropicSearchVersion(cfg.model) : 'new'
    try {
      result = await run(variant)
    } catch (err) {
      // An older Claude model may reject the newer tool version; try the basic one once.
      if (cfg.provider === 'anthropic' && variant === 'new' && isBadRequest(err)) result = await run('basic')
      else throw err
    }
  } catch (err) {
    logAIError({ operation: 'web_research', provider: cfg.provider, model: cfg.model, startedAt, error: err })
    throw toAIServiceError(err, cfg.provider)
  }

  // Some providers return temporary redirect links; store the real destination instead.
  const sources = await resolveRedirectLinks(collectSources(result.steps))
  return { provider: cfg.provider, model: cfg.model, text: result.text, sources }
}

/**
 * Asks for JSON matching `schema`, validates it with Zod, and on failure retries once with a
 * repair prompt that lists the problems (REQ-DISC-08). Throws a recoverable error if the
 * second answer is still invalid.
 */
export async function generateStructured<T>(opts: {
  schema: z.ZodType<T>
  system: string
  prompt: string
  /** Used in the error message, e.g. "firm dossier". */
  label: string
  /** Which configured model to use: extraction (reformatting), analysis or writing. */
  task: Exclude<AITask, 'research'>
}): Promise<ModelInfo & { data: T }> {
  const cfg = await resolveActive(opts.task)
  const model = createModel(cfg)
  const jsonSchema = JSON.stringify(z.toJSONSchema(opts.schema, { io: 'input', unrepresentable: 'any' }))
  const system = `${opts.system}

Respond with a single JSON object and nothing else: no prose and no Markdown code fences. It must match this JSON Schema:
${jsonSchema}`

  const messages: ModelMessage[] = [{ role: 'user', content: opts.prompt }]
  for (let attempt = 0; attempt < 2; attempt++) {
    let text: string
    const startedAt = Date.now()
    try {
      const result = await streamCall(cfg.provider, {
        model,
        system,
        input: { messages: [...messages] },
        maxOutputTokens: outputBudget(cfg.provider, 8000),
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(240_000)
      })
      text = result.text
    } catch (err) {
      logAIError({ operation: `structured:${opts.label}`, provider: cfg.provider, model: cfg.model, startedAt, error: err })
      throw toAIServiceError(err, cfg.provider)
    }

    const parsed = parseJsonObject(text)
    const checked = parsed.ok ? opts.schema.safeParse(parsed.value) : null
    if (checked?.success) return { provider: cfg.provider, model: cfg.model, data: checked.data }

    const problems = checked
      ? checked.error.issues
          .slice(0, 8)
          .map((i) => `- ${i.path.join('.') || '(root)'}: ${i.message}`)
          .join('\n')
      : '- The response was not valid JSON.'
    messages.push(
      { role: 'assistant', content: text.slice(0, 20_000) || '(empty response)' },
      {
        role: 'user',
        content: `That response did not match the required JSON Schema:\n${problems}\n\nReturn the corrected JSON object only. Do not add any information that was not in your previous answer or in the material I gave you.`
      }
    )
  }
  throw new AIServiceError(
    'invalid_response',
    `The AI returned the ${opts.label} in an unexpected format twice, so nothing was saved. Try again, or pick a different model in Settings.`
  )
}

function parseJsonObject(text: string): { ok: true; value: unknown } | { ok: false } {
  const unfenced = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '')
  const start = unfenced.indexOf('{')
  const end = unfenced.lastIndexOf('}')
  if (start === -1 || end <= start) return { ok: false }
  try {
    return { ok: true, value: JSON.parse(unfenced.slice(start, end + 1)) }
  } catch {
    return { ok: false }
  }
}

/** Gathers URL sources from every step, plus any URLs inside web search tool results. */
function collectSources(
  steps: ReadonlyArray<{ sources: ReadonlyArray<unknown>; content: ReadonlyArray<unknown> }>
): SourceLink[] {
  const found = new Map<string, SourceLink>()
  const add = (url: unknown, title: unknown) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || found.has(url)) return
    found.set(url, { url, title: typeof title === 'string' && title.trim() ? title.trim() : null })
  }
  const walk = (value: unknown, depth: number): void => {
    if (depth > 4 || value === null || typeof value !== 'object') return
    if (Array.isArray(value)) {
      for (const v of value) walk(v, depth + 1)
      return
    }
    const rec = value as Record<string, unknown>
    if (typeof rec['url'] === 'string') add(rec['url'], rec['title'])
    for (const v of Object.values(rec)) if (typeof v === 'object') walk(v, depth + 1)
  }
  for (const step of steps) {
    for (const src of step.sources) {
      const s = src as { sourceType?: string; url?: unknown; title?: unknown }
      if (s.sourceType === 'url') add(s.url, s.title)
    }
    for (const part of step.content) {
      const p = part as { type?: string; output?: unknown }
      if (p.type === 'tool-result') walk(p.output, 0)
    }
  }
  return [...found.values()].slice(0, 80)
}

function isBadRequest(err: unknown): boolean {
  const inner = RetryError.isInstance(err) ? err.lastError : err
  return APICallError.isInstance(inner) && inner.statusCode === 400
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
    encryptionAvailable: await keyStore.isEncryptionAvailable(),
    webSearchAvailable: activeProvider !== null && supportsWebSearch(activeProvider)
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
    logAIError({ operation: 'test_connection', provider: cfg.provider, model: cfg.model, startedAt: started, error: err })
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

/**
 * Applies a change to some tasks' models, keeping the others as they are; null resets every
 * task. Merging here (not in the renderer) means two quick changes can't overwrite each other.
 */
export async function setTaskModels(
  provider: AIProviderId,
  patch: Partial<TaskModels> | null
): Promise<AIConfigSnapshot> {
  const current = keyStore.getProviderStatus(provider).taskOverrides
  keyStore.saveTaskModels(provider, patch === null ? null : { ...current, ...patch })
  return getConfigSnapshot()
}

/**
 * Pings each distinct task model with the saved key, so a typo or a model the key can't use
 * shows up in Settings instead of halfway through a long search.
 */
export async function testTaskModels(provider: AIProviderId): Promise<TaskModelTestResult[]> {
  const status = keyStore.getProviderStatus(provider)
  if (!status.taskModels) return []
  const apiKey = await keyStore.readApiKey(provider)
  if (!apiKey) {
    throw new AIServiceError('missing_key', `Save an API key for ${PROVIDER_LABEL[provider]} first.`)
  }
  const models = status.taskModels
  const byModel = new Map<string, Promise<Omit<TaskModelTestResult, 'task' | 'model'>>>()
  for (const task of AI_TASKS) {
    const model = models[task]
    if (byModel.has(model)) continue
    const started = Date.now()
    byModel.set(
      model,
      generateText({
        model: createModel({ provider, apiKey, model, baseURL: null }),
        prompt: 'Reply with the single word: ok',
        maxOutputTokens: 64,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(30_000)
      }).then(
        () => ({ ok: true, latencyMs: Date.now() - started, message: null }),
        (err: unknown) => {
          logAIError({ operation: 'test_task_model', provider, model, startedAt: started, error: err })
          return { ok: false, latencyMs: null, message: toAIServiceError(err, provider).message }
        }
      )
    )
  }
  return Promise.all(
    AI_TASKS.map(async (task) => ({ task, model: models[task], ...(await byModel.get(models[task])!) }))
  )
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

  if (isDroppedConnection(inner)) {
    return new AIServiceError(
      'network',
      `The connection to ${name} was closed partway through a long request. Something on your network (a router, firewall, VPN or security software) may be cutting off long connections. Try again, or try a different network.`
    )
  }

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
      return new AIServiceError('bad_request', `${Name} couldn’t process the request. Check the model ID${provider === 'custom' ? ' and base URL' : ''}.`)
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

/** The server or something in between closed an established connection mid-request. */
function isDroppedConnection(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  const cause = (err as { cause?: { code?: string; message?: string } }).cause
  if (cause?.code === 'UND_ERR_SOCKET' || cause?.code === 'ECONNRESET') return true
  return /other side closed|socket hang up|terminated/i.test(`${err.message} ${cause?.message ?? ''}`)
}

function isNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return true
  const code = (err as { cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code
  if (code && /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|UND_ERR/.test(code)) return true
  return /fetch failed|network|socket/i.test(err.message)
}
