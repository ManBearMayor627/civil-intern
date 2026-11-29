import { RadioGroup } from 'radix-ui'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
 * Editable 1–5 stars, a Radix radio group (arrow keys move and select). "Use fit check rating"
 * hands the stars back to the fit check.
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
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <RadioGroup.Root
          value={value ? String(value) : ''}
          onValueChange={(v) => onChange(Number(v))}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-help`}
          orientation="horizontal"
          disabled={disabled}
          className="flex items-center gap-1"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <RadioGroup.Item
              key={n}
              value={String(n)}
              aria-label={`${n} star${n === 1 ? '' : 's'}`}
              className="rounded p-0.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50"
            >
              <Star aria-hidden="true" className={cn('size-5', value && n <= value ? 'fill-accent text-accent' : 'text-muted-foreground/50')} />
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <span className="ml-2 text-xs text-muted-foreground">
          {value ? (byStudent ? 'Set by you' : 'From the fit check') : 'Not rated yet'}
        </span>
        {byStudent && (
          <Button variant="ghost" size="sm" onClick={() => onChange(null)} disabled={disabled}>
            Use fit check rating
          </Button>
        )}
      </div>
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        {STARS_EXPLAINED}
      </p>
    </div>
  )
}
