import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/** SQLite CURRENT_TIMESTAMP is UTC without a zone marker ("YYYY-MM-DD HH:MM:SS"). */
export function parseSqliteUtc(value: string): Date | null {
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z')
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** "today at 3:42 PM" or "Mar 4 at 3:42 PM". */
export function formatSavedAt(d: Date): string {
  const sameDay = d.toDateString() === new Date().toDateString()
  const sameYear = d.getFullYear() === new Date().getFullYear()
  const day = sameDay
    ? 'today'
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
  return `${day} at ${formatTime(d)}`
}
