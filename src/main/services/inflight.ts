import { AIServiceError } from './aiService'

const inFlight = new Set<string>()

/** True while a request with this key is running. */
export const isRunning = (key: string): boolean => inFlight.has(key)

/**
 * Runs `fn` unless a request with the same key is already running, so a double click or a
 * second window can't start a duplicate (and duplicate-cost) AI request (REQ-DISC-02).
 */
export async function once<T>(key: string, label: string, fn: () => Promise<T>): Promise<T> {
  if (inFlight.has(key)) throw new AIServiceError('busy', `${label} is already running. Wait for it to finish.`)
  inFlight.add(key)
  try {
    return await fn()
  } finally {
    inFlight.delete(key)
  }
}
