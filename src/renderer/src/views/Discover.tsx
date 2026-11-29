import * as React from 'react'
import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileInput,
  FileSearch,
  Gauge,
  Info,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  TriangleAlert,
  X
} from 'lucide-react'
import type {
  DiscoveredItem,
  DiscoveryInput,
  DiscoveryProgress,
  DiscoveryRun,
  DiscoveryStep,
  ManualImportInput,
  Opportunity,
  SubDiscipline,
  TargetCity,
  UserProfile
} from '@shared/types'
import { DISCOVERY_STEPS, SUB_DISCIPLINES } from '@shared/types'
import { DisciplinePicker, DisciplineStyleSwitch } from '@/components/DisciplinePicker'
import { cn } from '@/lib/utils'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { providerMeta } from '@/lib/providers'
import {
  clearTask,
  createManual,
  checkLink,
  ensureLoaded,
  findRequirements,
  generateDossier,
  removeOpportunity,
  removeRun,
  runDiscovery,
  selectRun,
  saveDiscovered,
  taskKeys,
  useDiscoverState
} from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardHeader, CardTitle, Input, Label, Textarea } from '@/components/ui/primitives'
import { CheckboxField, ConfirmDialog, RadioCards, SelectField, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix'
import { ExternalLink } from '@/components/ExternalLink'
import {
  Elapsed,
  formatDeadline,
  formatWhen,
  LinkStatusNote,
  ListingBadge,
  postingLinkLabel,
  MatchBadge,
  RequirementList,
  SkeletonCards,
  SourceList
} from '@/components/research'
import { OpportunityDetail } from '@/views/OpportunityDetail'

type Tab = 'search' | 'manual' | 'saved'
const TAB_LABEL: Record<Tab, string> = { search: 'Search the web', manual: 'Manual / Handshake Import', saved: 'Saved' }

export function DiscoverView({
  onNavigate,
  onWriteLetter
}: {
  onNavigate: (view: 'profile' | 'settings') => void
  onWriteLetter: (opportunityId: string) => void
}) {
  const { opportunities, loadError } = useDiscoverState()
  const [tab, setTab] = React.useState<Tab>('search')
  const [openId, setOpenId] = React.useState<string | null>(null)

  React.useEffect(() => {
    void ensureLoaded()
  }, [])

  const open = (id: string) => setOpenId(id)

  if (openId) {
    return (
      <OpportunityDetail
        id={openId}
        backLabel={`Back to ${TAB_LABEL[tab]}`}
        onBack={() => setOpenId(null)}
        onGoToProfile={() => onNavigate('profile')}
        onWriteLetter={() => onWriteLetter(openId)}
      />
    )
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[2rem] leading-tight font-bold tracking-tight">Find Internships</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Find Summer 2027 postings and civil engineering firms near you, or import a posting from Handshake.
        </p>
      </header>
      {loadError && (
        <Alert tone="danger">
          <TriangleAlert aria-hidden="true" />
          {loadError}
        </Alert>
      )}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList aria-label="Discovery options">
          <TabsTrigger value="search">
            <Search aria-hidden="true" className="size-4" /> {TAB_LABEL.search}
          </TabsTrigger>
          <TabsTrigger value="manual">
            <FileInput aria-hidden="true" className="size-4" /> {TAB_LABEL.manual}
          </TabsTrigger>
          <TabsTrigger value="saved">
            <Bookmark aria-hidden="true" className="size-4" /> Saved{opportunities ? ` (${opportunities.length})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="search">
          <SearchTab onOpen={open} onNavigate={onNavigate} onManual={() => setTab('manual')} />
        </TabsContent>
        <TabsContent value="manual">
          <ManualTab onOpen={open} />
        </TabsContent>
        <TabsContent value="saved">
          <SavedTab opportunities={opportunities} onOpen={open} onSearch={() => setTab('search')} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// --- Search (REQ-DISC-01–04) -------------------------------------------------------

function SearchTab({
  onOpen,
  onNavigate,
  onManual
}: {
  onOpen: (id: string) => void
  onNavigate: (view: 'profile' | 'settings') => void
  onManual: () => void
}) {
  const { aiConfig } = useApp()
  const { history, selectedRunId, runningInput, lastInput, tasks, discoveryProgress } = useDiscoverState()
  const [listError, setListError] = React.useState<string | null>(null)
  const task = tasks[taskKeys.discovery]
  // Also running when Main is mid-search but this page didn't start it (e.g. after a reload).
  const running = task?.status === 'running' || discoveryProgress !== null
  const startedAt = task?.status === 'running' ? task.startedAt : (discoveryProgress?.startedAt ?? 0)
  const [profile, setProfile] = React.useState<UserProfile | null>(null)
  const [profileError, setProfileError] = React.useState<string | null>(null)
  /** Cities added on this form without saving them to the Profile. */
  const [extraCities, setExtraCities] = React.useState<TargetCity[]>([])
  const [cityError, setCityError] = React.useState<string | null>(null)
  const [city, setCity] = React.useState<string | null>(null)
  const [discipline, setDiscipline] = React.useState<SubDiscipline | null>(null)

  React.useEffect(() => {
    call(window.api.profile.get())
      .then((p) => {
        setProfile(p)
        setCity(p.targetCities[0]?.name ?? null)
        setDiscipline((p.subDisciplines[0] as SubDiscipline | undefined) ?? null)
      })
      .catch((err) => setProfileError(errorMessage(err)))
  }, [])

  if (!aiConfig.isReady) {
    return (
      <Alert tone="warning">
        <TriangleAlert aria-hidden="true" />
        <div className="space-y-3">
          <p>Discovery needs an AI provider with a tested API key.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onNavigate('settings')}>
              <SettingsIcon aria-hidden="true" /> Set up a provider
            </Button>
            <Button size="sm" variant="secondary" onClick={onManual}>
              Use Manual Import
            </Button>
          </div>
        </div>
      </Alert>
    )
  }

  if (!aiConfig.webSearchAvailable) {
    // REQ-DISC-04
    return (
      <Alert tone="info">
        <Info aria-hidden="true" />
        <div className="space-y-3">
          <p className="font-medium">Automated web discovery isn’t available with a custom endpoint</p>
          <p>
            Custom OpenAI-compatible endpoints can’t search the web. Add postings yourself with Manual / Handshake Import,
            or switch to Anthropic, Google or OpenAI in Settings to search automatically.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onManual}>
              <FileInput aria-hidden="true" /> Go to Manual / Handshake Import
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('settings')}>
              Open Settings
            </Button>
          </div>
        </div>
      </Alert>
    )
  }

  if (profileError) {
    return (
      <Alert tone="danger">
        <TriangleAlert aria-hidden="true" />
        {profileError}
      </Alert>
    )
  }
  if (!profile) return <SkeletonCards count={1} />

  const cityOptions = [...profile.targetCities, ...extraCities]
  const chosenCity = cityOptions.find((c) => c.name === city) ?? null
  const canSearch = chosenCity !== null && discipline !== null && !running
  const selectedRun = history?.find((r) => r.id === selectedRunId) ?? null

  const start = (input: DiscoveryInput) => {
    clearTask(taskKeys.discovery)
    void runDiscovery(input)
  }

  const submit = (e?: React.SyntheticEvent) => {
    e?.preventDefault()
    if (!canSearch || !chosenCity || !discipline) return
    start({ cities: [chosenCity], subDisciplines: [discipline] })
  }

  /** Adds a city (throws if saving it to the Profile fails, so the form can say why). */
  const addCity = async (c: TargetCity, saveToProfile: boolean) => {
    const existing = cityOptions.find((x) => x.name.toLowerCase() === c.name.toLowerCase())
    if (!existing) {
      if (saveToProfile) {
        setProfile(await call(window.api.profile.update({ targetCities: [...profile.targetCities, c] })))
      } else {
        setExtraCities((xs) => [...xs, c])
      }
    }
    setCity(existing?.name ?? c.name)
  }

  /** Removes a city from the choices (and from the Profile if it's saved there). Saved searches stay. */
  const removeCity = async (c: TargetCity) => {
    setCityError(null)
    try {
      if (profile.targetCities.some((x) => x.name === c.name)) {
        setProfile(await call(window.api.profile.update({ targetCities: profile.targetCities.filter((x) => x.name !== c.name) })))
      }
      setExtraCities((xs) => xs.filter((x) => x.name !== c.name))
      if (city === c.name) setCity(cityOptions.find((x) => x.name !== c.name)?.name ?? null)
    } catch (err) {
      setCityError(`Couldn’t remove ${c.name}: ${errorMessage(err)}`)
    }
  }

  const remove = async (run: DiscoveryRun) => {
    setListError(null)
    try {
      await removeRun(run.id)
    } catch (err) {
      setListError(`Couldn’t remove that search: ${errorMessage(err)}`)
    }
  }

  return (
    <div className="space-y-6">
      <Card aria-labelledby="search-heading">
        <CardHeader>
          <CardTitle id="search-heading">What should we search for?</CardTitle>
          <CardDescription>
            One city and one sub-discipline per search gives the deepest results. Each search is kept under Recent
            searches, so run one for each combination you’re interested in. Uses{' '}
            {providerMeta(aiConfig.activeProvider ?? 'anthropic').name} with live web search.
          </CardDescription>
        </CardHeader>
        <form onSubmit={submit} className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Location</legend>
            {cityOptions.length > 0 && (
              <RadioCards<string>
                ariaLabel="Location"
                value={city ?? undefined}
                onValueChange={setCity}
                className="sm:grid-cols-2 lg:grid-cols-3"
                options={cityOptions.map((c) => ({
                  value: c.name,
                  label: c.name,
                  description: c.radiusMiles ? `Within ${c.radiusMiles} miles` : 'City only'
                }))}
              />
            )}
            {cityOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="text-muted-foreground">Remove a city:</span>
                {cityOptions.map((c) => (
                  <Button
                    key={c.name}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void removeCity(c)}
                    aria-label={`Remove ${c.name} from your locations`}
                  >
                    <X aria-hidden="true" /> {c.name}
                  </Button>
                ))}
              </div>
            )}
            {cityError && (
              <p role="alert" className="text-sm text-danger">
                {cityError}
              </p>
            )}
            <AddCityForm onAdd={addCity} />
          </fieldset>

          <fieldset className="space-y-3">
            {/* The legend must be the fieldset's first child to name the group for screen readers. */}
            <legend className="float-left text-sm font-semibold">Sub-discipline</legend>
            <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
              Show as <DisciplineStyleSwitch />
            </div>
            <div className="clear-both" />
            <DisciplinePicker
              selection="single"
              idPrefix="disc"
              ariaLabel="Sub-discipline to search"
              value={discipline}
              onChange={setDiscipline}
            />
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="accent" size="lg" disabled={!canSearch} aria-disabled={!canSearch}>
              {running ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Search aria-hidden="true" />}
              {running ? 'Searching…' : 'Search for internships'}
            </Button>
            {!running && (!chosenCity || !discipline) && (
              <p className="text-sm text-muted-foreground">Choose a location and a sub-discipline to search.</p>
            )}
            {running && (
              <p className="text-sm text-muted-foreground">One search runs at a time. Browse your other results below.</p>
            )}
          </div>
        </form>
      </Card>

      <section aria-labelledby="results-heading" aria-busy={running} className="space-y-4">
        <h2 id="results-heading" className="sr-only">
          Search results
        </h2>
        <div aria-live="polite" className="space-y-4">
          {running && <SearchProgress progress={discoveryProgress} startedAt={startedAt} />}
          {task?.status === 'error' && !running && (
            <Alert tone="danger">
              <TriangleAlert aria-hidden="true" />
              <div className="space-y-3">
                <p>{task.message}</p>
                {task.code === 'web_search_unavailable' ? (
                  <Button size="sm" variant="secondary" onClick={onManual}>
                    Go to Manual Import
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled={!lastInput} onClick={() => lastInput && start(lastInput)}>
                    Try again
                  </Button>
                )}
              </div>
            </Alert>
          )}
        </div>
        {history && history.length > 0 && (
          <RecentSearches
            runs={history}
            selectedId={selectedRunId}
            runningId={running && runningInput ? discoveryRunKey(runningInput) : null}
            busy={running}
            onSelect={selectRun}
            onRefresh={(run) => start(run.input)}
            onRemove={(run) => void remove(run)}
          />
        )}
        {listError && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <span>{listError}</span>
          </Alert>
        )}
        {selectedRun ? (
          <Results run={selectedRun} onOpen={onOpen} />
        ) : (
          running && <SkeletonCards count={3} />
        )}
      </section>
    </div>
  )
}

/** Same slot key Main uses (opportunityService.discoveryRunId), to mark the card being refreshed. */
const discoveryRunKey = (input: DiscoveryInput) =>
  `${input.subDisciplines.join('+')}|${input.cities.map((c) => `${c.name.trim().toLowerCase()}@${c.radiusMiles ?? 'any'}`).join('+')}`

/** Type any city and radius right on the search form, optionally saving it to the Profile. */
function AddCityForm({ onAdd }: { onAdd: (city: TargetCity, saveToProfile: boolean) => Promise<void> }) {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [radius, setRadius] = React.useState('25')
  const [save, setSave] = React.useState(true)
  const [adding, setAdding] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const id = React.useId()
  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" /> Add a city
      </Button>
    )
  }
  const add = async () => {
    if (!name.trim() || adding) return
    setAdding(true)
    setError(null)
    try {
      await onAdd({ name: name.trim(), radiusMiles: radius ? Math.min(500, Math.max(1, Number(radius))) : null }, save)
      setName('')
      setOpen(false)
    } catch (err) {
      // Keep the form open with what was typed so the student can fix it or untick "save".
      setError(`Couldn’t add that city: ${errorMessage(err)}`)
    } finally {
      setAdding(false)
    }
  }
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface-2 p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>City or town</Label>
          <Input
            id={`${id}-name`}
            placeholder="For example New York, NY"
            value={name}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void add()
              }
              if (e.key === 'Escape') setOpen(false)
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-radius`}>Within (miles)</Label>
          <Input
            id={`${id}-radius`}
            inputMode="numeric"
            value={radius}
            onChange={(e) => setRadius(e.target.value.replace(/[^\d]/g, ''))}
          />
        </div>
      </div>
      <CheckboxField id={`${id}-save`} label="Also save this city to my Profile" checked={save} onCheckedChange={setSave} />
      {error && (
        <Alert tone="danger">
          <TriangleAlert aria-hidden="true" />
          <span>{error}</span>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => void add()} disabled={!name.trim() || adding}>
          {adding ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          Add
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

const STALE_DAYS = 14
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
const ago = (days: number) => (days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : `${Math.round(days / 7)} weeks ago`)
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/**
 * One card per saved search (sub-discipline and city). Click a card to see its results; refresh
 * re-runs it, marking what's new. Cards older than two weeks suggest a refresh.
 */
function RecentSearches({
  runs,
  selectedId,
  runningId,
  busy,
  onSelect,
  onRefresh,
  onRemove
}: {
  runs: DiscoveryRun[]
  selectedId: string | null
  runningId: string | null
  busy: boolean
  onSelect: (id: string) => void
  onRefresh: (run: DiscoveryRun) => void
  onRemove: (run: DiscoveryRun) => void
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">Recent searches</h3>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {runs.map((run) => {
          const title = `${run.input.subDisciplines.join(', ')} · ${run.input.cities
            .map((c) => (c.radiusMiles ? `${c.name} ${c.radiusMiles} mi` : c.name))
            .join(', ')}`
          const days = daysSince(run.searchedAt)
          const stale = days >= STALE_DAYS
          const postings = run.items.filter((i) => i.listingType === 'active_posting').length
          const fresh = run.items.filter((i) => i.isNew).length
          const selected = run.id === selectedId
          const refreshing = run.id === runningId
          // Searches from before one-city, one-sub-discipline searches can't be re-run as they are.
          const refreshable = run.input.cities.length === 1 && run.input.subDisciplines.length === 1
          return (
            <li
              key={run.id}
              className={cn(
                'flex items-stretch rounded-lg border-2 bg-surface transition',
                selected ? 'border-primary shadow-md' : 'border-border hover:border-input'
              )}
            >
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(run.id)}
                className="min-w-0 flex-1 space-y-1 rounded-l-md p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="block truncate font-display font-semibold">{title}</span>
                <span className="block text-xs text-muted-foreground">
                  {shortDate(run.searchedAt)} · {ago(days)}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span>
                    {postings} posting{postings === 1 ? '' : 's'} · {run.items.length - postings} firm
                    {run.items.length - postings === 1 ? '' : 's'}
                  </span>
                  {fresh > 0 && <Badge tone="success">{fresh} new</Badge>}
                  {refreshing ? (
                    <Badge tone="info">
                      <Loader2 aria-hidden="true" className="animate-spin" /> Refreshing…
                    </Badge>
                  ) : (
                    stale && (
                      <Badge tone="warning">
                        <CalendarClock aria-hidden="true" /> Refresh suggested
                      </Badge>
                    )
                  )}
                </span>
              </button>
              <div className="flex flex-col justify-between border-l border-border p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  disabled={busy || !refreshable}
                  onClick={() => onRefresh(run)}
                  aria-label={`Refresh ${title}`}
                  title={refreshable ? 'Run this search again' : 'Older multi-choice search: start a new one above'}
                >
                  <RefreshCw aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  disabled={refreshing}
                  onClick={() => onRemove(run)}
                  aria-label={`Remove ${title} from recent searches`}
                  title="Remove from recent searches (saved postings are kept)"
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Results({ run, onOpen }: { run: DiscoveryRun; onOpen: (id: string) => void }) {
  const postings = run.items.filter((i) => i.listingType === 'active_posting').length
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium">
          {run.items.length === 0
            ? 'No results found.'
            : `${postings} active posting${postings === 1 ? '' : 's'} and ${run.items.length - postings} target firm${run.items.length - postings === 1 ? '' : 's'}`}
        </p>
        <p className="text-xs text-muted-foreground">
          Searched {formatWhen(run.searchedAt)} for {run.input.cities.map((c) => c.name).join(', ')} ·{' '}
          {providerMeta(run.provider).name}
          {run.model ? ` · ${run.model}` : ''}
        </p>
      </div>
      {(run.unverifiedCount > 0 || (run.brokenLinkCount ?? 0) > 0 || (run.directLinkCount ?? 0) > 0) && (
        <Alert tone="info">
          <Info aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium">Every link was checked before showing it.</p>
            {run.unverifiedCount > 0 && (
              <p>
                {run.unverifiedCount} link{run.unverifiedCount === 1 ? '' : 's'} didn’t match a page the web search actually
                returned, so {run.unverifiedCount === 1 ? 'it was' : 'they were'} removed. Postings without a verified link are
                shown as Target Firms.
              </p>
            )}
            {(run.directLinkCount ?? 0) > 0 && (
              <p>
                {run.directLinkCount} posting{run.directLinkCount === 1 ? '' : 's'} found on a job board{' '}
                {run.directLinkCount === 1 ? 'now links' : 'now link'} to the firm’s own listing instead.
              </p>
            )}
            {(run.brokenLinkCount ?? 0) > 0 && (
              <p>
                {run.brokenLinkCount} link{run.brokenLinkCount === 1 ? '' : 's'} led to a missing page or a closed posting and{' '}
                {run.brokenLinkCount === 1 ? 'was' : 'were'} removed.
              </p>
            )}
          </div>
        </Alert>
      )}
      {run.items.length === 0 && (
        <Card>
          <p className="text-sm text-muted-foreground">
            Try more locations, a larger radius, or more sub-disciplines. You can also add a posting with Manual / Handshake
            Import.
          </p>
        </Card>
      )}
      <ul className="space-y-4">
        {run.items.map((item) => (
          <ResultCard key={item.key} item={item} onOpen={onOpen} />
        ))}
      </ul>
      <SourceList sources={run.sources} />
    </div>
  )
}

function ResultCard({ item, onOpen }: { item: DiscoveredItem; onOpen: (id: string) => void }) {
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [confirmUnsave, setConfirmUnsave] = React.useState(false)
  const { opportunities } = useDiscoverState()
  const saved = item.savedOpportunityId !== null
  const savedOpp = saved ? opportunities?.find((o) => o.id === item.savedOpportunityId) : undefined
  const hasResearch = Boolean(savedOpp?.dossier || savedOpp?.fitCheck)

  const unsave = async () => {
    if (!item.savedOpportunityId) return
    setBusy(true)
    setError(null)
    try {
      await removeOpportunity(item.savedOpportunityId)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const save = async (research: boolean) => {
    setBusy(true)
    setError(null)
    try {
      const opp = await saveDiscovered(item.key)
      if (research) {
        if (!opp.dossier) void generateDossier(opp.id)
        onOpen(opp.id)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li>
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ListingBadge type={item.listingType} />
            {item.isNew && <Badge tone="success">New since last search</Badge>}
          </span>
          {item.deadline && (
            <Badge tone="warning">
              <CalendarClock aria-hidden="true" /> Apply by {formatDeadline(item.deadline)}
            </Badge>
          )}
        </div>
        <h3 className="text-base font-semibold">
          {item.listingType === 'active_posting' ? (
            <>
              {item.roleTitle} <span className="font-normal text-muted-foreground">at</span> {item.companyName}
            </>
          ) : (
            item.companyName
          )}
        </h3>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {item.city && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="size-4" /> {item.city}
            </span>
          )}
          {item.subDiscipline && <span>{item.subDiscipline}</span>}
        </p>
        <p className="text-sm leading-relaxed">{item.description}</p>
        {item.requirements && item.requirements.length > 0 && (
          <RequirementList items={item.requirements} limit={4} headingLevel="h4" />
        )}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {/* Toggle: press again to remove it from the saved list. */}
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={saved}
            disabled={busy}
            title={saved ? 'Remove from your saved list' : 'Add to your saved list'}
            onClick={() => {
              if (!saved) void save(false)
              else if (hasResearch) setConfirmUnsave(true)
              else void unsave()
            }}
          >
            {saved ? (
              <>
                <BookmarkCheck aria-hidden="true" className="text-success" /> Saved
              </>
            ) : (
              <>
                <Bookmark aria-hidden="true" /> Save
              </>
            )}
          </Button>
          {saved && (
            <Button size="sm" variant="ghost" onClick={() => onOpen(item.savedOpportunityId as string)}>
              Open
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={() => void save(true)}>
            <FileSearch aria-hidden="true" /> Research firm
          </Button>
          {item.sourceUrl ? (
            <ExternalLink href={item.sourceUrl} className="ml-auto text-sm">
              {postingLinkLabel(item.sourceUrl, item.linkCheck, item.listingType !== 'active_posting')}
            </ExternalLink>
          ) : (
            <span className="ml-auto text-xs text-muted-foreground">No verified link</span>
          )}
        </div>
        {item.sourceUrl && item.linkCheck && item.linkCheck.status !== 'live' && (
          <LinkStatusNote check={item.linkCheck} className="flex justify-end text-right" />
        )}
        {item.sourceUrl && item.listingType === 'active_posting' && item.linkCheck?.site === 'job_board' && (
          <p className="text-right text-xs text-muted-foreground">
            Couldn’t find this posting on {item.companyName}’s own site, so the job-board listing is shown.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <ConfirmDialog
          open={confirmUnsave}
          onOpenChange={setConfirmUnsave}
          title={`Remove ${item.companyName} from your saved list?`}
          description="This also deletes the Firm Dossier and Fit Check you generated for it. The search result stays here, so you can save it again."
          confirmLabel="Remove"
          destructive
          onConfirm={() => void unsave()}
        />
      </Card>
    </li>
  )
}

// --- Manual / Handshake import (REQ-DISC-05) ---------------------------------------

const EMPTY_FORM = { companyName: '', roleTitle: '', city: '', subDiscipline: '', sourceUrl: '', description: '', deadline: '' }

function ManualTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { aiConfig } = useApp()
  const [form, setForm] = React.useState(EMPTY_FORM)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [created, setCreated] = React.useState<Opportunity | null>(null)
  const successRef = React.useRef<HTMLDivElement>(null)

  const field = (key: keyof typeof EMPTY_FORM) => ({
    id: `manual-${key}`,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const opp = await createManual(form as ManualImportInput)
      setCreated(opp)
      // Pull the requirements out of the pasted posting in the background.
      if (aiConfig.isReady && form.description.trim().length >= 80) void findRequirements(opp.id)
      if (opp.sourceUrl) void checkLink(opp.id)
      setForm(EMPTY_FORM)
      requestAnimationFrame(() => successRef.current?.focus())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {created && (
        <div ref={successRef} tabIndex={-1} className="focus-visible:outline-none">
          <Alert tone="success">
            <BookmarkCheck aria-hidden="true" />
            <div className="space-y-3">
              <p>
                Saved <strong>{created.roleTitle}</strong> at <strong>{created.companyName}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={!aiConfig.isReady}
                  onClick={() => {
                    void generateDossier(created.id)
                    onOpen(created.id)
                  }}
                >
                  <FileSearch aria-hidden="true" /> Generate Firm Dossier
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onOpen(created.id)}>
                  Open
                </Button>
              </div>
            </div>
          </Alert>
        </div>
      )}

      <Card aria-labelledby="manual-heading">
        <CardHeader>
          <CardTitle id="manual-heading">Add a posting yourself</CardTitle>
          <CardDescription>
            Paste a job link or description from Handshake, LinkedIn or a company site. Handshake links usually need you to
            be signed in, so pasting the description works best.
          </CardDescription>
        </CardHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="manual-companyName">Company *</Label>
              <Input {...field('companyName')} required autoComplete="off" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-roleTitle">Role title *</Label>
              <Input {...field('roleTitle')} required placeholder="e.g. Summer 2027 Civil Engineering Intern" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-city">City</Label>
              <Input {...field('city')} placeholder="e.g. Denver, CO" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-subDiscipline">Sub-discipline</Label>
              <SelectField
                id="manual-subDiscipline"
                value={form.subDiscipline}
                onValueChange={(v) => setForm((f) => ({ ...f, subDiscipline: v }))}
                options={SUB_DISCIPLINES}
                placeholder="Choose one (optional)"
                noneLabel="Not specified"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-sourceUrl">Job link</Label>
              <Input {...field('sourceUrl')} type="url" inputMode="url" placeholder="https://…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-deadline">Application deadline</Label>
              <Input {...field('deadline')} type="date" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="manual-description">Job description</Label>
            <Textarea {...field('description')} rows={10} placeholder="Paste the full posting here…" />
            <p className="text-xs text-muted-foreground">Add the link, the description, or both.</p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : <FileInput aria-hidden="true" />}
            Save opportunity
          </Button>
        </form>
      </Card>
    </div>
  )
}

// --- Saved opportunities -----------------------------------------------------------

function SavedTab({
  opportunities,
  onOpen,
  onSearch
}: {
  opportunities: Opportunity[] | null
  onOpen: (id: string) => void
  onSearch: () => void
}) {
  const { tasks } = useDiscoverState()
  if (!opportunities) return <SkeletonCards count={2} />
  if (opportunities.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          Nothing saved yet. Save results from a web search, or add a posting with Manual / Handshake Import.
        </p>
        <Button size="sm" variant="secondary" onClick={onSearch}>
          <Search aria-hidden="true" /> Search the web
        </Button>
      </Card>
    )
  }
  return (
    <ul className="space-y-3">
      {opportunities.map((o) => {
        const researching = tasks[taskKeys.dossier(o.id)]?.status === 'running'
        return (
          <li key={o.id}>
            <button
              type="button"
              onClick={() => onOpen(o.id)}
              className="flex w-full items-center gap-4 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <ListingBadge type={o.listingType} />
                  {o.fitCheck && <MatchBadge level={o.fitCheck.matchLevel} />}
                  {o.dossier && (
                    <Badge tone="success">
                      <FileSearch aria-hidden="true" /> Dossier
                    </Badge>
                  )}
                  {researching && (
                    <Badge>
                      <Loader2 aria-hidden="true" className="animate-spin" /> Researching…
                    </Badge>
                  )}
                </div>
                <p className="truncate font-medium">
                  {o.roleTitle} <span className="font-normal text-muted-foreground">at</span> {o.companyName}
                </p>
                {o.requirements && o.requirements.items.length > 0 && (
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-semibold">Requires:</span>{' '}
                    {o.requirements.items
                      .filter((r) => r.level === 'required')
                      .slice(0, 3)
                      .map((r) => r.text)
                      .join(' · ') || o.requirements.items.slice(0, 3).map((r) => r.text).join(' · ')}
                    {o.requirements.items.length > 3 ? ` · +${o.requirements.items.length - 3} more` : ''}
                  </p>
                )}
                <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                  {o.city && <span>{o.city}</span>}
                  {o.subDiscipline && <span>{o.subDiscipline}</span>}
                  {o.deadline && <span>Apply by {formatDeadline(o.deadline)}</span>}
                  {!o.fitCheck && (
                    <span className="inline-flex items-center gap-1">
                      <Gauge aria-hidden="true" className="size-3" /> No fit check yet
                    </span>
                  )}
                </p>
              </div>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const STEP_INFO: Record<DiscoveryStep, { label: string; hint: string }> = {
  searching: { label: 'Searching the web', hint: 'The longest step, usually a few minutes.' },
  reading: { label: 'Reading the results', hint: 'Pulling out postings, firms and requirements.' },
  checking: { label: 'Checking every link', hint: 'Opening each page to make sure it works and is still open.' },
  employer: { label: 'Finding employer career pages', hint: 'Swapping job-board links for the firm’s own listing.' }
}

/** Live checklist of the search's steps, fed by progress events from Main. */
function SearchProgress({
  progress,
  startedAt
}: {
  progress: (DiscoveryProgress & { stepStartedAt: number; startedAt: number }) | null
  startedAt: number
}) {
  const current = progress ? DISCOVERY_STEPS.indexOf(progress.step) : 0
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-lg font-semibold">Searching for internships</p>
        <p className="text-sm text-muted-foreground">
          Total <Elapsed startedAt={startedAt} /> · usually 5–10 minutes. You can switch tabs while you wait.
        </p>
      </div>
      <ol className="space-y-3">
        {DISCOVERY_STEPS.map((step, i) => {
          const info = STEP_INFO[step]
          const state = i < current ? 'done' : i === current ? 'active' : 'todo'
          return (
            <li key={step} className="flex gap-3" aria-current={state === 'active' ? 'step' : undefined}>
              <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center">
                {state === 'done' ? (
                  <CheckCircle2 className="size-5 text-success" />
                ) : state === 'active' ? (
                  <Loader2 className="size-5 animate-spin text-accent" />
                ) : (
                  <span className="size-3 rounded-full border-2 border-input" />
                )}
              </span>
              <div className="min-w-0">
                <p className={state === 'todo' ? 'text-muted-foreground' : 'font-medium'}>
                  {info.label}
                  <span className="sr-only">{state === 'done' ? ' (done)' : state === 'active' ? ' (in progress)' : ''}</span>
                  {state === 'active' && progress && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      <Elapsed startedAt={progress.stepStartedAt} />
                    </span>
                  )}
                </p>
                {state === 'active' && (
                  <p className="text-sm text-muted-foreground">{progress?.detail ?? info.hint}</p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
