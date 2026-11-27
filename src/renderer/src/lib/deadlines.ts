import type { OpportunityStatus } from '@shared/types'
import { SUBMITTED_STATUSES } from '@shared/types'

export type DeadlineInfo =
  | { kind: 'none' }
  | { kind: 'later'; days: number }
  | { kind: 'soon'; days: number }
  | { kind: 'overdue'; days: number }
  | { kind: 'submitted' }

/** Whole calendar days from today to a YYYY-MM-DD date, in the user's time zone. */
export function daysUntil(isoDate: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!m) return null
  const due = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((due - now) / 86_400_000)
}

/** REQ-TRK-03: warn within 7 calendar days unless the application is already in. */
export function deadlineInfo(deadline: string | null, status: OpportunityStatus, today = new Date()): DeadlineInfo {
  if (!deadline) return { kind: 'none' }
  if (SUBMITTED_STATUSES.includes(status)) return { kind: 'submitted' }
  const days = daysUntil(deadline, today)
  if (days === null) return { kind: 'none' }
  if (days < 0) return { kind: 'overdue', days: -days }
  if (days <= 7) return { kind: 'soon', days }
  return { kind: 'later', days }
}

export function dueLabel(info: DeadlineInfo): string | null {
  switch (info.kind) {
    case 'soon':
      return info.days === 0 ? 'Due today' : info.days === 1 ? 'Due tomorrow' : `Due in ${info.days} days`
    case 'overdue':
      return info.days === 1 ? 'Deadline passed yesterday' : `Deadline passed ${info.days} days ago`
    default:
      return null
  }
}
