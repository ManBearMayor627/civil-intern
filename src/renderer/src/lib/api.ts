import type { AppError, Result } from '@shared/types'

export class ApiError extends Error {
  constructor(public readonly error: AppError) {
    super(error.message)
  }
}

/** Unwraps a Result from the preload bridge, throwing a typed error on failure. */
export async function call<T>(promise: Promise<Result<T>>): Promise<T> {
  const res = await promise
  if (!res.ok) throw new ApiError(res.error)
  return res.data
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  return 'Something went wrong. Please try again.'
}
