import * as React from 'react'
import {
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  CheckCircle2,
  FileSearch,
  Gauge,
  Lightbulb,
  Loader2,
  MapPin,
  PenLine,
  RefreshCw,
  Scissors,
  SearchX,
  Trash2,
  TriangleAlert,
  UserRound
} from 'lucide-react'
import type { DocumentRecord, FirmDossier, FitCheck, Opportunity } from '@shared/types'
import { useApp } from '@/app-context'
import { StarsInput } from '@/components/Stars'
import { call } from '@/lib/api'
import { providerMeta } from '@/lib/providers'
import {
  checkLink,
  clearTask,
  findRequirements,
  generateDossier,
  removeOpportunity,
  runFitCheck,
  tailoringTips,
  taskKeys,
  updateOpportunity,
  useDiscoverState,
  type TaskState
} from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardTitle, Input, Label, Textarea } from '@/components/ui/primitives'
import { CheckboxField, ConfirmDialog } from '@/components/ui/radix'
import { ExternalLink } from '@/components/ExternalLink'
import {
  Elapsed,
  formatDeadline,
  formatWhen,
  hostname,
  DeadlineBadge,
  LinkStatusNote,
  ListingBadge,
  postingLinkLabel,
  MatchBadge,
  StatusSelect,
  RequirementList,
  SkeletonCards,
  SourceList
} from '@/components/research'

export function OpportunityDetail({
  id,
  backLabel,
  onBack,
  onGoToProfile,
  onWriteLetter
}: {
  id: string
  backLabel: string
  onBack: () => void
  onGoToProfile: () => void
  onWriteLetter: () => void
}) {
  const { opportunities, tasks } = useDiscoverState()
  const { aiConfig } = useApp()
  const opp = opportunities?.find((o) => o.id === id) ?? null
  const [confirmRemove, setConfirmRemove] = React.useState(false)
  const [resume, setResume] = React.useState<DocumentRecord | null | undefined>(undefined)
  const headingRef = React.useRef<HTMLHeadingElement>(null)

  React.useEffect(() => {
    headingRef.current?.focus()
    call(window.api.documents.list())
      .then((docs) => setResume(docs.find((d) => d.type === 'master_resume') ?? null))
      .catch(() => setResume(null))
  }, [id])

  // Links saved before link checking existed get checked once when opened (no AI cost).
  const needsLinkCheck = Boolean(opp?.sourceUrl && !opp.linkCheck)
  React.useEffect(() => {
    if (needsLinkCheck) void checkLink(id)
  }, [id, needsLinkCheck])

  if (!opp) {
    return (
      <div className="space-y-4">
        <BackButton label={backLabel} onClick={onBack} />
        <Alert tone="warning">
          <TriangleAlert aria-hidden="true" />
          This opportunity no longer exists.
        </Alert>
      </div>
    )
  }

  const linkTask = tasks[taskKeys.link(id)]
  const dossierTask = tasks[taskKeys.dossier(id)]
  const fitTask = tasks[taskKeys.fit(id)]

  return (
    <div className="space-y-6">
      <BackButton label={backLabel} onClick={onBack} />

      <header className="space-y-3">
        <ListingBadge type={opp.listingType} />
        <h1 ref={headingRef} tabIndex={-1} className="text-[2rem] leading-tight font-bold tracking-tight focus-visible:outline-none">
          {opp.roleTitle}
          <span className="block text-lg font-medium text-muted-foreground">{opp.companyName}</span>
        </h1>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {opp.city && (
            <li className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="size-4" /> {opp.city}
            </li>
          )}
          {opp.subDiscipline && <li>{opp.subDiscipline}</li>}
          {opp.deadline && (
            <li className="inline-flex items-center gap-1.5">
              <CalendarClock aria-hidden="true" className="size-4" /> Apply by {formatDeadline(opp.deadline)}
            </li>
          )}
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          {opp.sourceUrl && (
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-3">
                <ExternalLink href={opp.sourceUrl} className="text-sm">
                  {opp.linkCheck && (opp.linkCheck.status === 'broken' || opp.linkCheck.status === 'closed')
                    ? `Open link anyway (${hostname(opp.sourceUrl)})`
                    : postingLinkLabel(opp.sourceUrl, opp.linkCheck, opp.listingType === 'target_firm')}
                </ExternalLink>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearTask(taskKeys.link(opp.id))
                    void checkLink(opp.id)
                  }}
                  disabled={linkTask?.status === 'running'}
                >
                  {linkTask?.status === 'running' ? (
                    <Loader2 aria-hidden="true" className="animate-spin" />
                  ) : (
                    <RefreshCw aria-hidden="true" />
                  )}
                  {linkTask?.status === 'running' ? 'Checking…' : 'Check link'}
                </Button>
              </div>
              <div aria-live="polite">
                {linkTask?.status === 'error' ? (
                  <span className="text-xs text-danger">{linkTask.message}</span>
                ) : (
                  <LinkStatusNote check={opp.linkCheck} />
                )}
              </div>
            </div>
          )}
          <Button size="sm" className="ml-auto" onClick={onWriteLetter}>
            <PenLine aria-hidden="true" /> Write cover letter
          </Button>
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirmRemove(true)}>
            <Trash2 aria-hidden="true" /> Remove
          </Button>
        </div>
      </header>

      <TrackingCard opp={opp} />

      <RequirementsSection
        opp={opp}
        task={tasks[taskKeys.requirements(id)]}
        aiReady={aiConfig.isReady}
      />

      {opp.rawDescription && (
        <Card aria-labelledby="desc-heading">
          <CardTitle id="desc-heading" className="text-base">
            {opp.listingType === 'manual' ? 'Job description' : 'Summary'}
          </CardTitle>
          <p className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed">{opp.rawDescription}</p>
        </Card>
      )}

      <DossierSection
        opp={opp}
        task={dossierTask}
        webSearch={aiConfig.webSearchAvailable}
        aiReady={aiConfig.isReady}
      />
      <FitCheckSection opp={opp} task={fitTask} resume={resume} aiReady={aiConfig.isReady} onGoToProfile={onGoToProfile} />
      <TailoringSection opp={opp} task={tasks[taskKeys.tailor(id)]} aiReady={aiConfig.isReady} onGoToProfile={onGoToProfile} />

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${opp.companyName}?`}
        description="This deletes the opportunity, its dossier and its fit check from this computer. It can’t be undone."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          void removeOpportunity(opp.id).then(onBack)
        }}
      />
    </div>
  )
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} className="-ml-3">
      <ArrowLeft aria-hidden="true" /> {label}
    </Button>
  )
}

function ModelFootnote({ at, provider, model }: { at: string; provider: FirmDossier['provider']; model: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      Generated {formatWhen(at)} with {providerMeta(provider).name}
      {model ? ` · ${model}` : ''}
    </p>
  )
}

function TaskError({ task, onRetry, extra }: { task: TaskState | undefined; onRetry: () => void; extra?: React.ReactNode }) {
  if (task?.status !== 'error') return null
  return (
    <Alert tone="danger" className="mb-4">
      <TriangleAlert aria-hidden="true" />
      <div className="space-y-3">
        <p>{task.message}</p>
        <div className="flex flex-wrap gap-2">
          {extra}
          {task.code !== 'resume_missing' && (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              <RefreshCw aria-hidden="true" /> Try again
            </Button>
          )}
        </div>
      </div>
    </Alert>
  )
}

// --- Tracking: status, deadline, notes (REQ-TRK-02/03) ------------------------------

type TrackSave = { kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; message: string }

function TrackingCard({ opp }: { opp: Opportunity }) {
  const [deadline, setDeadline] = React.useState(opp.deadline ?? '')
  const [notes, setNotes] = React.useState(opp.notes)
  const [state, setState] = React.useState<TrackSave>({ kind: 'idle' })

  const save = async (patch: Parameters<typeof updateOpportunity>[1]) => {
    setState({ kind: 'saving' })
    try {
      await updateOpportunity(opp.id, patch)
      setState({ kind: 'saved' })
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Please try again.' })
    }
  }

  return (
    <Card aria-labelledby="tracking-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <CardTitle id="tracking-heading" className="text-base">
          Tracking
        </CardTitle>
        <span aria-live="polite" className="text-xs">
          {state.kind === 'saving' && <span className="text-muted-foreground">Saving…</span>}
          {state.kind === 'saved' && (
            <span className="inline-flex items-center gap-1 font-medium text-success">
              <CheckCircle2 aria-hidden="true" className="size-3.5" /> Saved
            </span>
          )}
          {state.kind === 'error' && <span className="text-danger">Not saved: {state.message}</span>}
        </span>
      </div>
      <div className="mb-5 space-y-2">
        <p id="track-stars-label" className="text-sm font-medium">
          How much this posting matters to you
        </p>
        <StarsInput id="track-stars" value={opp.stars} byStudent={opp.starsByStudent} onChange={(stars) => void save({ stars })} />
      </div>
      <div className="grid gap-4 md:grid-cols-[14rem_12rem_1fr]">
        <div className="space-y-2">
          <Label htmlFor="track-status">Status</Label>
          <StatusSelect id="track-status" value={opp.status} onChange={(status) => void save({ status })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="track-deadline">Application deadline</Label>
          <Input
            id="track-deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            onBlur={() => {
              if ((deadline || null) !== opp.deadline) void save({ deadline: deadline || null })
            }}
          />
          <DeadlineBadge deadline={opp.deadline} status={opp.status} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="track-notes">Notes</Label>
          <Textarea
            id="track-notes"
            rows={3}
            value={notes}
            placeholder="Contacts, next steps, interview dates…"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => {
              if (notes !== opp.notes) void save({ notes })
            }}
          />
        </div>
      </div>
      <ResumeSentFields opp={opp} onSave={(resumeSent) => void save({ resumeSent })} />
    </Card>
  )
}

/** REQ-RES-14: which resume file went to this employer. */
function ResumeSentFields({ opp, onSave }: { opp: Opportunity; onSave: (v: Opportunity['resumeSent']) => void }) {
  const [label, setLabel] = React.useState(opp.resumeSent?.label ?? '')
  const [date, setDate] = React.useState(opp.resumeSent?.date ?? '')
  const [note, setNote] = React.useState(opp.resumeSent?.note ?? '')
  const commit = (next: { label: string; date: string; note: string }) => {
    const value = next.label.trim() ? { label: next.label.trim(), date: next.date || null, note: next.note } : null
    const current = opp.resumeSent
    const same = (value === null && current === null) || (value && current && value.label === current.label && value.date === current.date && value.note === current.note)
    if (!same) onSave(value)
  }
  const needsLabel = !label.trim() && (!!date || !!note.trim())
  return (
    <fieldset className="mt-5 grid gap-4 border-t border-border pt-4 md:grid-cols-[1fr_12rem_1fr]">
      {needsLabel && (
        <p role="alert" className="text-sm text-warning md:col-span-3">
          Add the file name you sent so this can be saved.
        </p>
      )}
      <legend className="sr-only">Resume sent</legend>
      <div className="space-y-2">
        <Label htmlFor="sent-label">Resume sent (file name)</Label>
        <Input
          id="sent-label"
          placeholder="e.g. Resume_Structural.docx"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => commit({ label, date, note })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="sent-date">Date sent</Label>
        <Input id="sent-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => commit({ label, date, note })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="sent-note">Note</Label>
        <Input
          id="sent-note"
          placeholder="e.g. Used the Structural version plus the tailoring tips"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => commit({ label, date, note })}
        />
      </div>
    </fieldset>
  )
}

/** REQ-RES-11–13: 3–5 small resume changes for this posting, as a checklist. */
function TailoringSection({
  opp,
  task,
  aiReady,
  onGoToProfile
}: {
  opp: Opportunity
  task: TaskState | undefined
  aiReady: boolean
  onGoToProfile: () => void
}) {
  const running = task?.status === 'running'
  const tips = opp.tailoring
  const start = () => {
    clearTask(taskKeys.tailor(opp.id))
    void tailoringTips(opp.id)
  }
  const toggle = (id: string, done: boolean) => void updateOpportunity(opp.id, { tailoringItem: { id, done } })
  return (
    <Card aria-labelledby="tailor-heading" aria-busy={running}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle id="tailor-heading" className="flex items-center gap-2">
            <Scissors aria-hidden="true" className="size-5 text-primary" /> Tailoring tips
          </CardTitle>
          <CardDescription>
            3–5 small changes to make in your own resume file for this posting: what to move up, emphasize, reword or cut.
            Nothing is ever added that your resume doesn’t already show.
          </CardDescription>
        </div>
        {!running && (
          <Button variant={tips ? 'secondary' : 'primary'} size="sm" onClick={start} disabled={!aiReady}>
            {tips ? <RefreshCw aria-hidden="true" /> : <Scissors aria-hidden="true" />} {tips ? 'Get new tips' : 'Get tailoring tips'}
          </Button>
        )}
      </div>
      <div aria-live="polite">
        <TaskError
          task={task}
          onRetry={start}
          extra={
            task?.status === 'error' && task.code === 'resume_missing' ? (
              <Button size="sm" onClick={onGoToProfile}>
                <UserRound aria-hidden="true" /> Go to Profile
              </Button>
            ) : undefined
          }
        />
        {running && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Comparing your resume with this posting…{' '}
            <Elapsed startedAt={task.startedAt} />
          </p>
        )}
      </div>
      {!running && tips && (
        <div className="space-y-3">
          {tips.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No changes needed that your resume can honestly support. Try again after editing your resume.</p>
          ) : (
            <ul className="space-y-3">
              {tips.items.map((t) => (
                <li key={t.id} className="rounded-lg border border-border p-3">
                  <CheckboxField
                    id={`tip-${t.id}`}
                    checked={t.done}
                    onCheckedChange={(done) => toggle(t.id, done)}
                    label={
                      <span className={`block space-y-1 ${t.done ? 'text-muted-foreground line-through' : ''}`}>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t.kind}</span>
                        <span className="block">“{t.original}”</span>
                        <span className="block font-medium">→ {t.change || 'Remove this.'}</span>
                        <span className="block text-muted-foreground">{t.reason}</span>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          {tips.droppedCount > 0 && (
            <p className="text-xs text-muted-foreground">
              {tips.droppedCount} tip{tips.droppedCount === 1 ? ' was' : 's were'} left out because {tips.droppedCount === 1 ? 'it' : 'they'} didn’t match
              your resume’s text or would have added something it doesn’t show.
            </p>
          )}
          <ModelFootnote at={tips.generatedAt} provider={tips.provider} model={tips.model} />
        </div>
      )}
    </Card>
  )
}

// --- Listing requirements ----------------------------------------------------------

const REQ_SOURCE: Record<string, string> = {
  search: 'From the discovery web search',
  posting: 'Read from the job posting',
  description: 'From the job description you saved'
}

function RequirementsSection({ opp, task, aiReady }: { opp: Opportunity; task: TaskState | undefined; aiReady: boolean }) {
  const running = task?.status === 'running'
  const req = opp.requirements
  const start = () => {
    clearTask(taskKeys.requirements(opp.id))
    void findRequirements(opp.id)
  }
  const isFirm = opp.listingType === 'target_firm'

  return (
    <Card aria-labelledby="req-heading" aria-busy={running}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle id="req-heading" className="flex items-center gap-2">
            <ClipboardList aria-hidden="true" className="size-5 text-primary" /> Requirements
          </CardTitle>
          <CardDescription>What the listing asks for. Only requirements the posting actually states are shown.</CardDescription>
        </div>
        {req && !running && !isFirm && (
          <Button variant="secondary" size="sm" onClick={start} disabled={!aiReady}>
            <RefreshCw aria-hidden="true" /> Check again
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {running && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Finding requirements…{' '}
              <Elapsed startedAt={task.startedAt} />
            </p>
            <SkeletonCards count={1} />
          </div>
        )}
        <TaskError task={task} onRetry={start} />
      </div>

      {!running && !req && (
        isFirm ? (
          <p className="text-sm text-muted-foreground">
            No open posting has been found for this firm yet, so there are no listed requirements. Import the posting when one
            opens.
          </p>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">
              {opp.listingType === 'manual'
                ? 'Pull the requirements out of the job description you saved.'
                : 'Read the job posting and list its requirements.'}
            </p>
            <Button onClick={start} disabled={!aiReady}>
              <ClipboardList aria-hidden="true" /> Find requirements
            </Button>
          </div>
        )
      )}

      {!running && req && (
        <div className="space-y-4">
          {req.items.length > 0 ? (
            <RequirementList items={req.items} />
          ) : (
            <p className="text-sm text-muted-foreground">{req.note ?? 'No requirements are listed.'}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {REQ_SOURCE[req.source]} · {formatWhen(req.extractedAt)}
          </p>
        </div>
      )}
    </Card>
  )
}

// --- Firm Dossier (REQ-DISC-06/07) -------------------------------------------------

function DossierSection({
  opp,
  task,
  webSearch,
  aiReady
}: {
  opp: Opportunity
  task: TaskState | undefined
  webSearch: boolean
  aiReady: boolean
}) {
  const running = task?.status === 'running'
  const dossier = opp.dossier
  const start = () => {
    clearTask(taskKeys.dossier(opp.id))
    void generateDossier(opp.id)
  }

  return (
    <Card aria-labelledby="dossier-heading" aria-busy={running}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle id="dossier-heading" className="flex items-center gap-2">
            <FileSearch aria-hidden="true" className="size-5 text-primary" /> Firm Dossier
          </CardTitle>
          <CardDescription>
            {webSearch
              ? 'Researched with live web search. Every project links to the page it came from.'
              : 'Your AI provider can’t search the web, so the dossier is built from the job description only.'}
          </CardDescription>
        </div>
        {dossier && !running && (
          <Button variant="secondary" size="sm" onClick={start} disabled={!aiReady}>
            <RefreshCw aria-hidden="true" /> Regenerate
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {running && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Researching {opp.companyName}… This usually takes 30 seconds to 2 minutes.{' '}
              <Elapsed startedAt={task.startedAt} />
            </p>
            <SkeletonCards count={2} />
          </div>
        )}
        <TaskError task={task} onRetry={start} />
      </div>

      {!running && !dossier && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Get an overview of {opp.companyName}: office locations, specialties, the software they use, and real projects
            they’ve worked on.
          </p>
          <Button onClick={start} disabled={!aiReady}>
            <FileSearch aria-hidden="true" /> Generate Firm Dossier
          </Button>
          {!aiReady && <p className="text-sm text-muted-foreground">Set up an AI provider in Settings first.</p>}
        </div>
      )}

      {!running && dossier && <DossierBody dossier={dossier} />}
    </Card>
  )
}

function DossierBody({ dossier }: { dossier: FirmDossier }) {
  return (
    <div className="space-y-6">
      {!dossier.usedWebSearch && (
        <Alert tone="info">
          <TriangleAlert aria-hidden="true" />
          Based only on the job description. Nothing here was checked against the web.
        </Alert>
      )}
      <section aria-labelledby="overview-h" className="space-y-2">
        <h3 id="overview-h" className="text-sm font-semibold">
          Overview
        </h3>
        <p className="text-sm leading-relaxed">{dossier.overview}</p>
        {dossier.website && (
          <ExternalLink href={dossier.website} className="text-sm">
            {hostname(dossier.website)}
          </ExternalLink>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <TagGroup id="offices-h" title="Office locations" items={dossier.officeLocations} empty="None found" />
        <TagGroup id="spec-h" title="Primary specialties" items={dossier.specialties} empty="None found" />
        <TagGroup id="skills-h" title="Technical skills & software" items={dossier.technicalSkills} empty="None mentioned" />
      </div>

      <section aria-labelledby="projects-h" className="space-y-3">
        <h3 id="projects-h" className="text-sm font-semibold">
          Notable projects
        </h3>
        {dossier.projects.length > 0 ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {dossier.projects.map((p) => (
              <li key={p.sourceUrl + p.name} className="space-y-2 rounded-lg border border-border p-4">
                <p className="font-medium">{p.name}</p>
                {p.location && (
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin aria-hidden="true" className="size-3.5" /> {p.location}
                  </p>
                )}
                <p className="text-sm leading-relaxed">{p.summary}</p>
                <ExternalLink href={p.sourceUrl} className="text-sm">
                  Source: {hostname(p.sourceUrl)}
                </ExternalLink>
              </li>
            ))}
          </ul>
        ) : (
          <Alert tone="warning">
            <SearchX aria-hidden="true" />
            <div>
              <p className="font-medium">No verified projects found</p>
              <p className="mt-1">{dossier.noProjectsReason}</p>
            </div>
          </Alert>
        )}
      </section>

      <SourceList sources={dossier.sources} />
      <ModelFootnote at={dossier.generatedAt} provider={dossier.provider} model={dossier.model} />
    </div>
  )
}

function TagGroup({ id, title, items, empty }: { id: string; title: string; items: string[]; empty: string }) {
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className="text-sm font-semibold">
        {title}
      </h3>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((t) => (
            <li key={t}>
              <Badge>{t}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  )
}

// --- Fit Check (REQ-FIT-01–03) -----------------------------------------------------

function FitCheckSection({
  opp,
  task,
  resume,
  aiReady,
  onGoToProfile
}: {
  opp: Opportunity
  task: TaskState | undefined
  resume: DocumentRecord | null | undefined
  aiReady: boolean
  onGoToProfile: () => void
}) {
  const running = task?.status === 'running'
  const fit = opp.fitCheck
  const [noResume, setNoResume] = React.useState(false)

  const start = () => {
    clearTask(taskKeys.fit(opp.id))
    // REQ-FIT-03: without a Master Resume, send the user to Profile instead of calling the AI.
    if (resume === null) {
      setNoResume(true)
      return
    }
    setNoResume(false)
    void runFitCheck(opp.id)
  }

  const stale = fit && resume && resume.updatedAt !== fit.resumeUpdatedAt
  const goToProfile = (
    <Button size="sm" onClick={onGoToProfile}>
      <UserRound aria-hidden="true" /> Go to Profile
    </Button>
  )

  return (
    <Card aria-labelledby="fit-heading" aria-busy={running}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle id="fit-heading" className="flex items-center gap-2">
            <Gauge aria-hidden="true" className="size-5 text-primary" /> Fit Check
          </CardTitle>
          <CardDescription>
            Compares your Master Resume with this {opp.rawDescription ? 'job description' : 'firm'}
            {opp.dossier ? ' and its dossier' : ''}. It only credits what your resume actually says.
          </CardDescription>
        </div>
        {fit && !running && (
          <Button variant="secondary" size="sm" onClick={start} disabled={!aiReady}>
            <RefreshCw aria-hidden="true" /> Run again
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {noResume && (
          <Alert tone="warning" className="mb-4">
            <TriangleAlert aria-hidden="true" />
            <div className="space-y-3">
              <p>Upload your Master Resume in the Profile tab before running a Fit Check.</p>
              {goToProfile}
            </div>
          </Alert>
        )}
        <TaskError task={task} onRetry={start} extra={task?.status === 'error' && task.code === 'resume_missing' ? goToProfile : undefined} />
        {running && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Comparing your resume… <Elapsed startedAt={task.startedAt} />
            </p>
            <SkeletonCards count={1} />
          </div>
        )}
      </div>

      {!running && !fit && (
        <div className="flex flex-col items-start gap-3">
          <Button onClick={start} disabled={!aiReady || resume === undefined}>
            <Gauge aria-hidden="true" /> Run Fit Check
          </Button>
          {!opp.dossier && !opp.rawDescription && (
            <p className="text-sm text-muted-foreground">Tip: generate the Firm Dossier first so there’s something to compare against.</p>
          )}
        </div>
      )}

      {!running && fit && (
        <FitBody fit={fit} stale={Boolean(stale)} />
      )}
    </Card>
  )
}

function FitBody({ fit, stale }: { fit: FitCheck; stale: boolean }) {
  return (
    <div className="space-y-6">
      {stale && (
        <Alert tone="info">
          <TriangleAlert aria-hidden="true" />
          Your resume has changed since this check. Run it again to see an updated result.
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <MatchBadge level={fit.matchLevel} />
        <p className="flex-1 text-sm leading-relaxed">{fit.summary}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="strengths-h" className="space-y-2">
          <h3 id="strengths-h" className="text-sm font-semibold">
            Matched strengths
          </h3>
          {fit.strengths.length ? (
            <ul className="space-y-2">
              {fit.strengths.map((s) => (
                <li key={s} className="flex gap-2 text-sm">
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No clear matches found.</p>
          )}
        </section>
        <section aria-labelledby="missing-h" className="space-y-2">
          <h3 id="missing-h" className="text-sm font-semibold">
            Missing keywords & software
          </h3>
          {fit.missingKeywords.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {fit.missingKeywords.map((k) => (
                <li key={k}>
                  <Badge tone="warning">{k}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing major is missing.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="suggest-h" className="space-y-2">
        <h3 id="suggest-h" className="text-sm font-semibold">
          What to emphasize on your resume
        </h3>
        <ol className="space-y-2">
          {fit.suggestions.map((s) => (
            <li key={s} className="flex gap-2 rounded-lg bg-surface-2 p-3 text-sm leading-relaxed">
              <Lightbulb aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
              {s}
            </li>
          ))}
        </ol>
      </section>
      <ModelFootnote at={fit.generatedAt} provider={fit.provider} model={fit.model} />
    </div>
  )
}
