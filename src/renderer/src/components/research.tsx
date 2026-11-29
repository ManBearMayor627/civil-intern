import * as React from 'react'
import { AlarmClock, Briefcase, Building2, CircleAlert, CircleCheck, CirclePlus, FileInput, Link2, Link2Off } from 'lucide-react'
import type { LinkCheck, ListingRequirement, ListingType, MatchLevel, OpportunityStatus, SourceLink } from '@shared/types'
import { LISTING_LABELS, OPPORTUNITY_STATUSES, STATUS_LABELS } from '@shared/types'
import { deadlineInfo, dueLabel } from '@/lib/deadlines'
import { SelectField } from '@/components/ui/radix'
import { Badge } from '@/components/ui/primitives'
import { ExternalLink } from '@/components/ExternalLink'

const LISTING_TONE: Record<ListingType, 'info' | 'neutral' | 'warning'> = {
  active_posting: 'info',
  target_firm: 'neutral',
  manual: 'warning'
}
const LISTING_ICON: Record<ListingType, React.ReactNode> = {
  active_posting: <Briefcase aria-hidden="true" />,
  target_firm: <Building2 aria-hidden="true" />,
  manual: <FileInput aria-hidden="true" />
}

/** REQ-DISC-03: every result is labelled Active Posting, Target Firm or Manual Import. */
export function ListingBadge({ type }: { type: ListingType }) {
  return (
    <Badge tone={LISTING_TONE[type]}>
      {LISTING_ICON[type]}
      {LISTING_LABELS[type]}
    </Badge>
  )
}

const MATCH_TONE: Record<MatchLevel, 'success' | 'info' | 'warning'> = {
  Strong: 'success',
  Moderate: 'info',
  Stretch: 'warning'
}

export function MatchBadge({ level }: { level: MatchLevel }) {
  return (
    <Badge tone={MATCH_TONE[level]} className="px-3 py-1 text-sm">
      {level} match
    </Badge>
  )
}

/** REQ-TRK-03 warning badge: due within 7 days (or passed) and not yet applied. */
export function DeadlineBadge({ deadline, status }: { deadline: string | null; status: OpportunityStatus }) {
  const info = deadlineInfo(deadline, status)
  const label = dueLabel(info)
  if (!label) return null
  return (
    <Badge tone={info.kind === 'overdue' ? 'danger' : 'warning'}>
      <AlarmClock aria-hidden="true" />
      {label}
    </Badge>
  )
}

export function StatusSelect({
  id,
  value,
  onChange,
  disabled
}: {
  id: string
  value: OpportunityStatus
  onChange: (status: OpportunityStatus) => void
  disabled?: boolean
}) {
  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : undefined}>
      <SelectField
        id={id}
        value={value}
        onValueChange={(v) => v && onChange(v as OpportunityStatus)}
        placeholder="Status"
        options={OPPORTUNITY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
      />
    </div>
  )
}

/** Link text that says where the link goes: the firm's own site, or a job board. */
export function postingLinkLabel(url: string, check: LinkCheck | null | undefined, isFirm: boolean): string {
  const host = hostname(url)
  if (isFirm) return `Source (${host})`
  if (check?.site === 'job_board') return `View on ${host} (job board)`
  if (check?.site === 'employer' || check?.site === 'ats') return `View posting on ${host}`
  return `View posting (${host})`
}

/** One-line result of the live link check. */
export function LinkStatusNote({ check, className = '' }: { check: LinkCheck | null | undefined; className?: string }) {
  if (!check) return null
  const when = formatWhen(check.checkedAt)
  if (check.status === 'live') {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-success ${className}`}>
        <CircleCheck aria-hidden="true" className="size-3.5" /> Link checked {when}
      </span>
    )
  }
  if (check.status === 'unconfirmed') {
    return (
      <span className={`inline-flex items-start gap-1 text-xs text-warning ${className}`}>
        <CircleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" /> Couldn’t confirm this link. {check.reason}
      </span>
    )
  }
  return (
    <span className={`inline-flex items-start gap-1 text-xs font-medium text-danger ${className}`}>
      <Link2Off aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      {check.status === 'closed' ? 'Posting closed.' : 'Broken link.'} {check.reason}
    </span>
  )
}

/** Required and preferred qualifications from a listing. `limit` shows a compact preview. */
export function RequirementList({
  items,
  limit,
  headingLevel = 'h3'
}: {
  items: ListingRequirement[]
  limit?: number
  headingLevel?: 'h3' | 'h4'
}) {
  const required = items.filter((r) => r.level === 'required')
  const preferred = items.filter((r) => r.level === 'preferred')
  const H = headingLevel

  if (limit !== undefined) {
    const shown = [...required, ...preferred].slice(0, limit)
    const more = items.length - shown.length
    return (
      <div className="space-y-1.5">
        <H className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Requirements</H>
        <ul className="space-y-1 text-sm">
          {shown.map((r) => (
            <li key={r.text} className="flex gap-2">
              {r.level === 'required' ? (
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <CirclePlus aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <span>
                {r.text}
                {r.level === 'preferred' && <span className="text-muted-foreground"> (preferred)</span>}
              </span>
            </li>
          ))}
        </ul>
        {more > 0 && <p className="text-xs text-muted-foreground">+{more} more</p>}
      </div>
    )
  }

  const group = (title: string, list: ListingRequirement[], preferredGroup: boolean) =>
    list.length > 0 && (
      <section className="space-y-2">
        <H className="text-sm font-semibold">{title}</H>
        <ul className="space-y-1.5 text-sm">
          {list.map((r) => (
            <li key={r.text} className="flex gap-2">
              {preferredGroup ? (
                <CirclePlus aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              ) : (
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              )}
              {r.text}
            </li>
          ))}
        </ul>
      </section>
    )
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {group('Required', required, false)}
      {group('Preferred', preferred, true)}
    </div>
  )
}

/** Seconds since `startedAt`. Hidden from screen readers so it isn't announced every second. */
export function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.max(0, Math.round((now - startedAt) / 1000))
  return (
    <span aria-hidden="true" className="tabular-nums">
      {s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`}
    </span>
  )
}

/** Loading skeleton for AI web searches (REQ-DISC-02). */
export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <div className="h-5 w-28 animate-pulse rounded-full bg-surface-2" />
          <div className="h-5 w-2/3 animate-pulse rounded bg-surface-2" />
          <div className="h-4 w-full animate-pulse rounded bg-surface-2" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-surface-2" />
        </div>
      ))}
    </div>
  )
}

/** Collapsible list of the pages the web search actually returned. */
export function SourceList({ sources: all, label = 'Sources from the web search' }: { sources: SourceLink[]; label?: string }) {
  // A search can return the same page more than once; list each page once.
  const sources = all.filter((s, i) => all.findIndex((x) => x.url === s.url) === i)
  if (sources.length === 0) return null
  return (
    <details className="group rounded-lg border border-border">
      <summary className="flex cursor-pointer items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <Link2 aria-hidden="true" className="size-4 text-muted-foreground" />
        {label} ({sources.length})
      </summary>
      <ol className="space-y-2 border-t border-border px-4 py-3 text-sm">
        {sources.map((s) => (
          <li key={s.url} className="break-words">
            <ExternalLink href={s.url} className="font-normal">
              {s.title ?? hostname(s.url)}
            </ExternalLink>
          </li>
        ))}
      </ol>
    </details>
  )
}

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function formatDeadline(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatWhen(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}
