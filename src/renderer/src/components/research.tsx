import * as React from 'react'
import { Briefcase, Building2, FileInput, Link2 } from 'lucide-react'
import type { ListingType, MatchLevel, SourceLink } from '@shared/types'
import { LISTING_LABELS } from '@shared/types'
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
export function SourceList({ sources, label = 'Sources from the web search' }: { sources: SourceLink[]; label?: string }) {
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
