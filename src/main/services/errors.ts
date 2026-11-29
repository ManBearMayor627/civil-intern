import type { AppError } from '@shared/types'

/** A non-AI failure with a fixed, user-facing message (unknown record, missing resume, …). */
export class AppFailure extends Error {
  constructor(
    public readonly code: Extract<AppError['code'], 'not_found' | 'resume_missing' | 'profile_incomplete' | 'validation'>,
    message: string
  ) {
    super(message)
  }
  toAppError(): AppError {
    return { code: this.code, message: this.message }
  }
}
