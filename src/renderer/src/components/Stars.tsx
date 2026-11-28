import * as React from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/** REQ-RES-04: what stars are for, wherever they appear. */
export const STARS_EXPLAINED =
  'Stars tell the app which postings matter most to you. Improve my resume learns from your top-starred postings in each sub-discipline. Fit checks set them; change them anytime.'

/** Read-only stars for lists and cards. */
export function StarsDisplay({ value, byStudent }: { value: number | null; byStudent: boolean }) {
  if (!value) return null
  const label = `${value} of 5 stars${byStudent ? ', set by you' : ', from the fit check'}`
  return (
    <span className="inline-flex items-center gap-0.5" title={`${label}. ${STARS_EXPLAINED}`}>
      <span className="sr-only">{label}</span>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn('size-3.5', n <= value ? 'fill-accent text-accent' : 'text-muted-foreground/40')}
        />
      ))}
    </span>
  )
}

/**
 * Editable 1–5 stars as a radio group: arrow keys move and select, as for any radio group.
 * Choosing the current value again clears it, so the fit check can set it again.
 */
export function StarsInput({
  id,
  value,
  byStudent,
  onChange,
  disabled
}: {
  id: string
  value: number | null
  byStudent: boolean
  onChange: (stars: number | null) => void
  disabled?: boolean
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const focusIndex = Math.max(0, (value ?? 1) - 1)

  const onKeyDown = (e: React.KeyboardEvent, n: number) => {
    const next = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? n + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? n - 1 : null
    if (next === null || next < 1 || next > 5) return
    e.preventDefault()
    refs.current[next - 1]?.focus()
    onChange(next)
  }

  return (
    <div className="space-y-1.5">
      <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`} className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el
            }}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            tabIndex={n - 1 === focusIndex ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(value === n ? null : n)}
            onKeyDown={(e) => onKeyDown(e, n)}
            className="rounded p-0.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50"
          >
            <Star aria-hidden="true" className={cn('size-5', value && n <= value ? 'fill-accent text-accent' : 'text-muted-foreground/50')} />
          </button>
        ))}
        <span className="ml-2 text-xs text-muted-foreground">
          {value ? (byStudent ? 'Set by you' : 'From the fit check') : 'Not rated yet'}
        </span>
      </div>
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        {STARS_EXPLAINED}
      </p>
    </div>
  )
}
