import * as React from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, KanbanSquare, Search, Table2, TriangleAlert, X } from 'lucide-react'
import type { Opportunity, OpportunityStatus } from '@shared/types'
import { LISTING_LABELS, OPPORTUNITY_STATUSES, STATUS_LABELS, SUB_DISCIPLINES } from '@shared/types'
import { errorMessage } from '@/lib/api'
import { daysUntil } from '@/lib/deadlines'
import { cn } from '@/lib/utils'
import { ensureLoaded, updateOpportunity, useDiscoverState } from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, Input, Label } from '@/components/ui/primitives'
import { SelectField, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix'
import { StarsDisplay } from '@/components/Stars'
import { DeadlineBadge, formatDeadline, ListingBadge, MatchBadge, SkeletonCards, StatusSelect } from '@/components/research'
import { OpportunityDetail } from '@/views/OpportunityDetail'

type Mode = 'board' | 'table'
interface Filters {
  status: OpportunityStatus | ''
  city: string
  discipline: string
  text: string
}
const NO_FILTERS: Filters = { status: '', city: '', discipline: '', text: '' }

const MODE_KEY = 'tracker.mode'
function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'table' ? 'table' : 'board'
  } catch {
    return 'board'
  }
}

export function TrackerView({
  onNavigate,
  onWriteLetter
}: {
  onNavigate: (view: 'profile' | 'discover') => void
  onWriteLetter: (opportunityId: string) => void
}) {
  const { opportunities, loadError } = useDiscoverState()
  const [mode, setMode] = React.useState<Mode>(readMode)
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [announcement, setAnnouncement] = React.useState('')
  const [moveError, setMoveError] = React.useState<string | null>(null)

  React.useEffect(() => {
    void ensureLoaded()
  }, [])

  const changeMode = (m: Mode) => {
    setMode(m)
    try {
      localStorage.setItem(MODE_KEY, m)
    } catch {
      // per-viewer convenience only
    }
  }

  /** REQ-TRK-02: persist immediately, announce the move. */
  const move = React.useCallback(async (opp: Opportunity, status: OpportunityStatus) => {
    if (opp.status === status) return
    setMoveError(null)
    try {
      await updateOpportunity(opp.id, { status })
      setAnnouncement(`Moved ${opp.roleTitle} at ${opp.companyName} to ${STATUS_LABELS[status]}.`)
    } catch (err) {
      setMoveError(errorMessage(err))
    }
  }, [])

  // REQ-TRK-04: filters apply as you change them.
  const filtered = React.useMemo(() => {
    const text = filters.text.trim().toLowerCase()
    return (opportunities ?? []).filter(
      (o) =>
        (!filters.status || o.status === filters.status) &&
        (!filters.city || (o.city ?? '') === filters.city) &&
        (!filters.discipline || (o.subDiscipline ?? '') === filters.discipline) &&
        (!text || `${o.companyName} ${o.roleTitle} ${o.notes}`.toLowerCase().includes(text))
    )
  }, [opportunities, filters])

  if (openId) {
    return (
      <OpportunityDetail
        id={openId}
        backLabel="Back to My Applications"
        onBack={() => setOpenId(null)}
        onGoToProfile={() => onNavigate('profile')}
        onWriteLetter={() => onWriteLetter(openId)}
      />
    )
  }

  const all = opportunities ?? []
  const cities = [...new Set(all.map((o) => o.city).filter((c): c is string => Boolean(c)))].sort()
  const disciplines = [
    ...new Set([...SUB_DISCIPLINES.filter((d) => all.some((o) => o.subDiscipline === d)), ...all.map((o) => o.subDiscipline ?? '')])
  ].filter(Boolean)
  const filtering = filters.status || filters.city || filters.discipline || filters.text

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight">My Applications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every saved opportunity, by stage. Status changes save immediately.
          </p>
        </div>
      </header>

      {loadError && (
        <Alert tone="danger">
          <TriangleAlert aria-hidden="true" />
          {loadError}
        </Alert>
      )}
      {!opportunities && !loadError && <SkeletonCards count={2} />}

      {opportunities && opportunities.length === 0 && (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">Nothing to track yet. Save postings or firms in Find Internships first.</p>
          <Button size="sm" onClick={() => onNavigate('discover')}>
            <Search aria-hidden="true" /> Go to Find Internships
          </Button>
        </Card>
      )}

      {opportunities && opportunities.length > 0 && (
        <Tabs value={mode} onValueChange={(v) => changeMode(v as Mode)}>
          <div className="space-y-4">
            <TabsList aria-label="Applications view">
              <TabsTrigger value="board">
                <KanbanSquare aria-hidden="true" className="size-4" /> Board
              </TabsTrigger>
              <TabsTrigger value="table">
                <Table2 aria-hidden="true" className="size-4" /> Table
              </TabsTrigger>
            </TabsList>

            <div role="search" aria-label="Filter opportunities" className="flex flex-wrap items-end gap-3">
              <div className="w-48 space-y-1">
                <Label htmlFor="filter-status" className="text-xs">
                  Status
                </Label>
                <SelectField
                  id="filter-status"
                  value={filters.status}
                  onValueChange={(v) => setFilters((f) => ({ ...f, status: v as OpportunityStatus | '' }))}
                  placeholder="All statuses"
                  noneLabel="All statuses"
                  options={OPPORTUNITY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
                />
              </div>
              <div className="w-44 space-y-1">
                <Label htmlFor="filter-city" className="text-xs">
                  City
                </Label>
                <SelectField
                  id="filter-city"
                  value={filters.city}
                  onValueChange={(v) => setFilters((f) => ({ ...f, city: v }))}
                  placeholder="All cities"
                  noneLabel="All cities"
                  options={cities}
                />
              </div>
              <div className="w-60 space-y-1">
                <Label htmlFor="filter-discipline" className="text-xs">
                  Sub-discipline
                </Label>
                <SelectField
                  id="filter-discipline"
                  value={filters.discipline}
                  onValueChange={(v) => setFilters((f) => ({ ...f, discipline: v }))}
                  placeholder="All sub-disciplines"
                  noneLabel="All sub-disciplines"
                  options={disciplines}
                />
              </div>
              <div className="w-64 space-y-1">
                <Label htmlFor="filter-text" className="text-xs">
                  Search
                </Label>
                <Input
                  id="filter-text"
                  type="search"
                  placeholder="Company, role or notes"
                  value={filters.text}
                  onChange={(e) => setFilters((f) => ({ ...f, text: e.target.value }))}
                />
              </div>
              {filtering && (
                <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
                  <X aria-hidden="true" /> Clear filters
                </Button>
              )}
            </div>
          </div>

          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Showing {filtered.length} of {all.length} opportunit{all.length === 1 ? 'y' : 'ies'}
          </p>
          {moveError && (
            <Alert tone="danger" className="mt-3">
              <TriangleAlert aria-hidden="true" />
              {moveError}
            </Alert>
          )}

          <TabsContent value="board">
            <Board items={filtered} onlyStatus={filters.status || null} onOpen={setOpenId} onMove={move} />
          </TabsContent>
          <TabsContent value="table">
            <TrackerTable items={filtered} onOpen={setOpenId} onMove={move} />
          </TabsContent>
        </Tabs>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}

// --- Kanban board (REQ-TRK-01) -----------------------------------------------------

function Board({
  items,
  onlyStatus,
  onOpen,
  onMove
}: {
  items: Opportunity[]
  onlyStatus: OpportunityStatus | null
  onOpen: (id: string) => void
  onMove: (opp: Opportunity, status: OpportunityStatus) => Promise<void>
}) {
  const [dragOver, setDragOver] = React.useState<OpportunityStatus | null>(null)
  const columns = onlyStatus ? [onlyStatus] : OPPORTUNITY_STATUSES
  const byId = new Map(items.map((o) => [o.id, o]))

  return (
    <div className="-mx-2 flex gap-4 overflow-x-auto px-2 pb-4 pt-1">
      {columns.map((status) => {
        const cards = items.filter((o) => o.status === status)
        return (
          <section
            key={status}
            aria-labelledby={`col-${status}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(status)
            }}
            onDragLeave={() => setDragOver((s) => (s === status ? null : s))}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(null)
              const opp = byId.get(e.dataTransfer.getData('text/plain'))
              if (opp) void onMove(opp, status)
            }}
            className={cn(
              'flex w-72 shrink-0 flex-col rounded-xl border border-border bg-surface/60 p-3 transition-colors',
              dragOver === status && 'border-primary bg-primary-soft/40'
            )}
          >
            <h2 id={`col-${status}`} className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
              {STATUS_LABELS[status]}
              <Badge>{cards.length}</Badge>
            </h2>
            {cards.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                Nothing here
              </p>
            ) : (
              <ul className="space-y-3">
                {cards.map((o) => (
                  <li
                    key={o.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', o.id)
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    className="cursor-grab space-y-2 rounded-lg border border-border bg-background p-3 shadow-sm active:cursor-grabbing"
                  >
                    <div className="flex flex-wrap gap-1.5">
                      <DeadlineBadge deadline={o.deadline} status={o.status} />
                      {o.fitCheck && <MatchBadge level={o.fitCheck.matchLevel} />}
                      <StarsDisplay value={o.stars} byStudent={o.starsByStudent} />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpen(o.id)}
                      className="block w-full rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="block text-sm font-medium leading-snug hover:underline">{o.roleTitle}</span>
                      <span className="block text-sm text-muted-foreground">{o.companyName}</span>
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {[o.city, o.deadline ? `Apply by ${formatDeadline(o.deadline)}` : null, LISTING_LABELS[o.listingType]]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <div>
                      <Label htmlFor={`move-${o.id}`} className="sr-only">
                        Status for {o.roleTitle} at {o.companyName}
                      </Label>
                      <StatusSelect id={`move-${o.id}`} value={o.status} onChange={(s) => void onMove(o, s)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

// --- Sortable table (REQ-TRK-01) ---------------------------------------------------

type SortKey = 'company' | 'role' | 'status' | 'city' | 'discipline' | 'deadline' | 'updated'
const STATUS_ORDER = new Map(OPPORTUNITY_STATUSES.map((s, i) => [s, i]))

function compare(a: Opportunity, b: Opportunity, key: SortKey): number {
  const text = (x: string | null | undefined, y: string | null | undefined) => {
    if (!x && !y) return 0
    if (!x) return 1 // blanks last
    if (!y) return -1
    return x.localeCompare(y, undefined, { sensitivity: 'base' })
  }
  switch (key) {
    case 'company':
      return text(a.companyName, b.companyName)
    case 'role':
      return text(a.roleTitle, b.roleTitle)
    case 'status':
      return (STATUS_ORDER.get(a.status) ?? 0) - (STATUS_ORDER.get(b.status) ?? 0)
    case 'city':
      return text(a.city, b.city)
    case 'discipline':
      return text(a.subDiscipline, b.subDiscipline)
    case 'deadline': {
      const da = a.deadline ? daysUntil(a.deadline) : null
      const db = b.deadline ? daysUntil(b.deadline) : null
      if (da === null && db === null) return 0
      if (da === null) return 1
      if (db === null) return -1
      return da - db
    }
    case 'updated':
      return a.updatedAt.localeCompare(b.updatedAt)
  }
}

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: 'company', label: 'Company' },
  { key: 'role', label: 'Role' },
  { key: 'status', label: 'Status', className: 'w-52' },
  { key: 'city', label: 'City' },
  { key: 'discipline', label: 'Sub-discipline' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'updated', label: 'Updated' }
]

function TrackerTable({
  items,
  onOpen,
  onMove
}: {
  items: Opportunity[]
  onOpen: (id: string) => void
  onMove: (opp: Opportunity, status: OpportunityStatus) => Promise<void>
}) {
  const [sort, setSort] = React.useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'deadline', dir: 'asc' })
  const sorted = [...items].sort((a, b) => {
    const c = compare(a, b, sort.key)
    // Keep blanks last in both directions.
    const blankA = sort.key === 'deadline' ? !a.deadline : false
    const blankB = sort.key === 'deadline' ? !b.deadline : false
    if (blankA !== blankB) return blankA ? 1 : -1
    return sort.dir === 'asc' ? c : -c
  })

  if (items.length === 0) {
    return <p className="mt-4 text-sm text-muted-foreground">No opportunities match these filters.</p>
  }

  return (
    <div className="mt-2 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
        <caption className="sr-only">Saved opportunities. Column headers sort the table.</caption>
        <thead className="bg-surface-2/60">
          <tr>
            {COLUMNS.map((c) => {
              const active = sort.key === c.key
              const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cn('px-3 py-2 font-semibold', c.className)}
                >
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key && s.dir === 'asc' ? 'desc' : 'asc' }))}
                    className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    {c.label}
                    <Icon aria-hidden="true" className={cn('size-3.5', !active && 'text-muted-foreground')} />
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((o) => (
            <tr key={o.id} className="border-t border-border align-top hover:bg-surface-2/40">
              <td className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => onOpen(o.id)}
                  className="rounded text-left font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                >
                  {o.companyName}
                </button>
                <div className="mt-1">
                  <ListingBadge type={o.listingType} />
                </div>
              </td>
              <td className="px-3 py-2">{o.roleTitle}</td>
              <td className="px-3 py-2">
                <Label htmlFor={`status-${o.id}`} className="sr-only">
                  Status for {o.roleTitle} at {o.companyName}
                </Label>
                <StatusSelect id={`status-${o.id}`} value={o.status} onChange={(s) => void onMove(o, s)} />
              </td>
              <td className="px-3 py-2">{o.city ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="px-3 py-2">{o.subDiscipline ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="space-y-1 px-3 py-2">
                {o.deadline ? formatDeadline(o.deadline) : <span className="text-muted-foreground">—</span>}
                <div className="flex flex-wrap items-center gap-2">
                  <DeadlineBadge deadline={o.deadline} status={o.status} />
                  <StarsDisplay value={o.stars} byStudent={o.starsByStudent} />
                </div>
              </td>
              <td className="px-3 py-2 text-muted-foreground">{formatUpdated(o.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function formatUpdated(sqlite: string): string {
  const d = new Date(sqlite.includes('T') ? sqlite : `${sqlite.replace(' ', 'T')}Z`)
  return Number.isNaN(d.getTime()) ? sqlite : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
