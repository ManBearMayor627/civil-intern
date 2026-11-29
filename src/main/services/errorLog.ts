/**
 * A small local diagnostics log for failed AI calls, so a failure on someone else's computer can
 * be diagnosed. Records only metadata (provider, model, error type, HTTP status, socket code and
 * timing): never API keys, prompts, resumes or provider response bodies. Main process only.
 */
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { APICallError, RetryError } from 'ai'

const MAX_BYTES = 256_000

export function logPath(): string {
  return join(app.getPath('userData'), 'logs', 'ai-errors.log')
}

/** Strips anything that looks like a credential from free text before it is written. */
function scrub(text: string): string {
  return text
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, '[redacted]')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[redacted]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
    .replace(/[A-Za-z0-9_-]{32,}/g, '[redacted]')
    .slice(0, 200)
}

export function logAIError(entry: {
  operation: string
  provider: string
  model: string
  startedAt: number
  error: unknown
}): void {
  try {
    const inner = RetryError.isInstance(entry.error) ? entry.error.lastError : entry.error
    const cause = (inner as { cause?: { code?: string; name?: string } } | undefined)?.cause
    const line = JSON.stringify({
      at: new Date().toISOString(),
      op: entry.operation,
      provider: entry.provider,
      model: entry.model,
      elapsedMs: Date.now() - entry.startedAt,
      error: inner instanceof Error ? inner.name : typeof inner,
      status: APICallError.isInstance(inner) ? (inner.statusCode ?? null) : null,
      causeCode: cause?.code ?? null,
      message: inner instanceof Error ? scrub(inner.message) : null
    })
    const file = logPath()
    mkdirSync(join(file, '..'), { recursive: true })
    try {
      if (statSync(file).size > MAX_BYTES) renameSync(file, `${file}.old`)
    } catch {
      // no log yet
    }
    appendFileSync(file, `${line}\n`)
  } catch {
    // Logging must never break the app.
  }
}
