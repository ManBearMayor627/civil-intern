import * as React from 'react'
import {
  Check,
  CheckCircle2,
  CircleDot,
  Download,
  FileText,
  Gauge,
  Loader2,
  Redo2,
  RefreshCw,
  Search,
  Sparkles,
  TriangleAlert,
  Undo2,
  UserRound,
  WandSparkles,
  X
} from 'lucide-react'
import type {
  CoverLetter,
  ExportFormat,
  LetterProgress,
  LetterScorecard,
  LetterSuggestion,
  Opportunity,
  SuggestionCategory
} from '@shared/types'
import { LETTER_STEPS, RUBRIC_INFO, SCORE_TARGET, SUGGESTION_CATEGORIES } from '@shared/types'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { formatTime } from '@/lib/utils'
import {
  clearTask,
  dismissDraftNotice,
  ensureLoaded,
  generateDraft,
  loadLetter,
  rescoreLetter,
  reviewLetter,
  storeSavedLetter,
  taskKeys,
  useDiscoverState,
  type TaskState
} from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardTitle, Label, Textarea } from '@/components/ui/primitives'
import { BODY_WORDS, checkLetter, countWords, letterBody, type BannedPhrase, type GateResult } from '@shared/letterQuality'
import { ConfirmDialog, SelectField } from '@/components/ui/radix'
import { Elapsed, ListingBadge, SkeletonCards } from '@/components/research'

type Nav = (view: 'profile' | 'discover') => void

export function WorkshopView({ initialOpportunityId, onNavigate }: { initialOpportunityId: string | null; onNavigate: Nav }) {
  const { opportunities, loadError } = useDiscoverState()
  const [selected, setSelected] = React.useState<string | null>(initialOpportunityId)

  React.useEffect(() => {
    void ensureLoaded()
  }, [])

  const current = opportunities?.find((o) => o.id === selected) ?? null

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight">Cover Letter Workshop</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft, review and tailor a letter for each opportunity. Every change saves automatically.
          </p>
        </div>
        {opportunities && opportunities.length > 0 && (
          <div className="w-full max-w-md space-y-2">
            <Label htmlFor="workshop-opportunity">Opportunity</Label>
            <SelectField
              id="workshop-opportunity"
              value={current?.id ?? ''}
              onValueChange={(v) => setSelected(v || null)}
              placeholder="Choose a saved opportunity"
              options={opportunities.map((o) => ({ value: o.id, label: `${o.roleTitle} · ${o.companyName}` }))}
            />
          </div>
        )}
      </header>

      {loadError && (
        <Alert tone="danger">
          <TriangleAlert aria-hidden="true" />
          {loadError}
        </Alert>
      )}
      {!opportunities && !loadError && <SkeletonCards count={1} />}
      {opportunities && opportunities.length === 0 && (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Save an opportunity in Find Internships first. Each cover letter is linked to one opportunity.
          </p>
          <Button size="sm" onClick={() => onNavigate('discover')}>
            <Search aria-hidden="true" /> Go to Find Internships
          </Button>
        </Card>
      )}
      {opportunities && opportunities.length > 0 && !current && (
        <Card>
          <p className="text-sm text-muted-foreground">Choose an opportunity above to start its cover letter.</p>
        </Card>
      )}
      {current && <LetterWorkspace key={current.id} opp={current} onNavigate={onNavigate} />}
    </div>
  )
}

// --- Workspace ---------------------------------------------------------------------

type SaveState = { kind: 'idle' } | { kind: 'dirty' } | { kind: 'saving' } | { kind: 'saved'; at: Date } | { kind: 'error'; message: string }


function LetterWorkspace({ opp, onNavigate }: { opp: Opportunity; onNavigate: Nav }) {
  const { aiConfig } = useApp()
  const { letters, letterRev, tasks, lastDraft, lastReview, letterProgress } = useDiscoverState()
  const letter = letters[opp.id]
  const rev = letterRev[opp.id] ?? 0
  const draftTask = tasks[taskKeys.draft(opp.id)]
  const reviewTask = tasks[taskKeys.review(opp.id)]
  const rescoreTask = tasks[taskKeys.rescore(opp.id)]
  const drafting = draftTask?.status === 'running'
  const reviewing = reviewTask?.status === 'running'
  const rescoring = rescoreTask?.status === 'running'
  const busy = drafting || reviewing || rescoring
  const progress = letterProgress[opp.id]
  const [filter, setFilter] = React.useState<SuggestionCategory | 'All'>('All')

  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const [content, setContent] = React.useState(letter?.content ?? '')
  const [save, setSave] = React.useState<SaveState>({ kind: 'idle' })
  const [confirmReplace, setConfirmReplace] = React.useState(false)
  const [announcement, setAnnouncement] = React.useState('')
  const [exportState, setExportState] = React.useState<{ busy: ExportFormat | null; message: string | null; error: string | null }>({
    busy: null,
    message: null,
    error: null
  })

  // Text replaced from outside the editor (first load, AI draft): adopt it (render-time sync).
  const [syncedRev, setSyncedRev] = React.useState(rev)
  const lastSaved = React.useRef(letter?.content ?? '')
  if (rev !== syncedRev) {
    setSyncedRev(rev)
    setContent(letter?.content ?? '')
  }

  React.useEffect(() => {
    void loadLetter(opp.id)
  }, [opp.id])

  // Live quality checks (REQ-CLG-14–18): need the resume text and the banned-phrase list.
  const [qualityData, setQualityData] = React.useState<{ resume: string; banned: BannedPhrase[] } | null>(null)
  const [qualityError, setQualityError] = React.useState<string | null>(null)
  const loadQualityData = React.useCallback(() => {
    Promise.all([call(window.api.documents.list()), call(window.api.coverLetters.getBannedPhrases())])
      .then(([docs, banned]) => {
        setQualityError(null)
        setQualityData({ resume: docs.find((d) => d.type === 'master_resume')?.extractedText ?? '', banned })
      })
      .catch((err) => {
        setQualityData(null)
        setQualityError(errorMessage(err))
      })
  }, [])
  React.useEffect(loadQualityData, [loadQualityData])
  const gates = React.useMemo(
    () =>
      qualityData && content.trim()
        ? checkLetter({
            letter: content,
            resume: qualityData.resume,
            banned: qualityData.banned,
            firm: {
              companyName: opp.companyName,
              office: opp.city,
              projects: opp.dossier?.projects.map((p) => p.name) ?? [],
              specialties: opp.dossier?.specialties ?? []
            }
          })
        : null,
    [content, qualityData, opp]
  )

  // --- Autosave (REQ-CL-06) ---------------------------------------------------------
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = React.useRef<string | null>(null)

  const persist = React.useCallback(
    async (text: string, suggestionStatuses?: { id: string; status: LetterSuggestion['status'] }[]) => {
      setSave({ kind: 'saving' })
      try {
        const saved = await call(window.api.coverLetters.save({ opportunityId: opp.id, content: text, suggestionStatuses }))
        lastSaved.current = text
        storeSavedLetter(saved)
        setSave(pending.current === null ? { kind: 'saved', at: new Date() } : { kind: 'dirty' })
      } catch (err) {
        setSave({ kind: 'error', message: errorMessage(err) })
      }
    },
    [opp.id]
  )

  const flush = React.useCallback(async () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const text = pending.current
    pending.current = null
    if (text !== null && text !== lastSaved.current) await persist(text)
  }, [persist])

  const onEdit = (text: string) => {
    setContent(text)
    pending.current = text
    setSave({ kind: 'dirty' })
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 800)
  }

  // Save anything pending when leaving the workspace.
  React.useEffect(() => () => void flush(), [flush])

  // --- AI actions -------------------------------------------------------------------
  const startDraft = async () => {
    clearTask(taskKeys.draft(opp.id))
    await flush()
    void generateDraft(opp.id)
  }
  const startReview = async () => {
    clearTask(taskKeys.review(opp.id))
    await flush()
    void reviewLetter(opp.id)
  }
  const startRescore = async () => {
    clearTask(taskKeys.rescore(opp.id))
    await flush()
    void rescoreLetter(opp.id)
  }
  const showSuggestionsFor = (c: SuggestionCategory) => {
    setFilter(c)
    document.getElementById('suggestions-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // --- Accept / Dismiss (REQ-CL-05) -------------------------------------------------
  const accept = (s: LetterSuggestion) => {
    const ta = textareaRef.current
    if (!ta) return
    const start = ta.value.indexOf(s.original)
    if (start === -1) return
    const end = start + s.original.length
    ta.focus()
    ta.setSelectionRange(start, end)
    // insertText goes through the browser's editing pipeline, so Ctrl+Z can undo it.
    const ok = document.execCommand('insertText', false, s.replacement)
    if (!ok) ta.setRangeText(s.replacement, start, end, 'end')
    const next = ta.value
    setContent(next)
    pending.current = null
    if (timer.current) clearTimeout(timer.current)
    void persist(next, [{ id: s.id, status: 'applied' }])
    setAnnouncement(`Suggestion applied. Press Control+Z in the editor to undo it.`)
  }

  const dismiss = (s: LetterSuggestion) => {
    void flush().then(() => persist(textareaRef.current?.value ?? content, [{ id: s.id, status: 'dismissed' }]))
    setAnnouncement('Suggestion dismissed.')
  }

  const undoRedo = (cmd: 'undo' | 'redo') => {
    textareaRef.current?.focus()
    document.execCommand(cmd)
  }

  // --- Export (REQ-CL-07) -----------------------------------------------------------
  const exportAs = async (format: ExportFormat) => {
    setExportState({ busy: format, message: null, error: null })
    try {
      await flush()
      const r = await call(window.api.coverLetters.export(opp.id, format))
      setExportState({ busy: null, message: r.status === 'saved' ? `Saved to ${r.filePath}` : null, error: null })
    } catch (err) {
      setExportState({ busy: null, message: null, error: errorMessage(err) })
    }
  }

  if (letter === undefined) return <SkeletonCards count={2} />

  const hasText = content.trim().length > 0
  const draftInfo = lastDraft[opp.id]
  const suggestions = letter?.suggestions ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ListingBadge type={opp.listingType} />
        <p className="text-sm text-muted-foreground">
          {opp.dossier ? 'Uses your Master Resume and this firm’s dossier.' : 'Uses your Master Resume and the saved job details.'}
          {!opp.dossier && ' Generate a Firm Dossier in My Applications for a more tailored draft.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="accent"
          onClick={() => (hasText ? setConfirmReplace(true) : void startDraft())}
          disabled={!aiConfig.isReady || busy}
        >
          {drafting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <WandSparkles aria-hidden="true" />}
          {drafting ? 'Writing draft…' : 'Generate Rough First Draft'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void startReview()}
          disabled={!aiConfig.isReady || !hasText || busy}
        >
          {reviewing ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Sparkles aria-hidden="true" />}
          {reviewing ? 'Reviewing…' : 'Review & Tailor Draft'}
        </Button>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void exportAs('docx')} disabled={!hasText || exportState.busy !== null}>
            {exportState.busy === 'docx' ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
            Export .docx
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void exportAs('pdf')} disabled={!hasText || exportState.busy !== null}>
            {exportState.busy === 'pdf' ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
            Export .pdf
          </Button>
        </div>
      </div>
      {!aiConfig.isReady && (
        <p className="text-sm text-muted-foreground">Set up an AI provider in Settings to generate or review drafts. You can still write and export.</p>
      )}

      <div aria-live="polite" className="space-y-3">
        {exportState.message && (
          <Alert tone="success">
            <CheckCircle2 aria-hidden="true" />
            <span className="break-all">{exportState.message}</span>
          </Alert>
        )}
        {exportState.error && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            {exportState.error}
          </Alert>
        )}
        <TaskAlert task={draftTask} what="draft" onRetry={() => void startDraft()} onProfile={() => onNavigate('profile')} />
        {draftInfo && !drafting && (
          <Alert tone="warning">
            <TriangleAlert aria-hidden="true" />
            <div className="flex-1 space-y-2">
              <p className="font-medium">
                {draftInfo.letter.scorecard ? 'Your draft was checked and scored. Make it yours before you send it.' : 'This is a rough first draft. Make it yours before you send it.'}
              </p>
              {draftInfo.reviewError && (
                <p>
                  {draftInfo.reviewStoppedEarly ? (
                    <>
                      <strong>The automatic review stopped early</strong> ({draftInfo.reviewError}). The scorecard shows
                      the last check that finished. Click <strong>Rescore</strong> to check again.
                    </>
                  ) : (
                    <>
                      <strong>The automatic review didn’t finish</strong> ({draftInfo.reviewError}), so this draft wasn’t
                      checked. Click <strong>Score this letter</strong> to try the check again.
                    </>
                  )}
                </p>
              )}
              <p>
                Read every sentence, check that everything is true, and rewrite anything that doesn’t sound like you.
                Hiring managers can tell when a letter is generic.
              </p>
              {draftInfo.unsupportedTerms.length > 0 && (
                <p>
                  <strong>Check these:</strong> the draft mentions {draftInfo.unsupportedTerms.join(', ')}, which{' '}
                  {draftInfo.unsupportedTerms.length === 1 ? 'isn’t' : 'aren’t'} in your Master Resume. Remove{' '}
                  {draftInfo.unsupportedTerms.length === 1 ? 'it' : 'them'} unless you can back {draftInfo.unsupportedTerms.length === 1 ? 'it' : 'them'} up.
                </p>
              )}
              {(draftInfo.suggestedDetails?.length ?? 0) > 0 && (
                <p>
                  <strong>Make it stronger:</strong> add{' '}
                  {draftInfo.suggestedDetails
                    .map((s) => (s.effect ? `${s.field.toLowerCase()} (for ${s.effect})` : s.field.toLowerCase()))
                    .join(', ')}{' '}
                  under Cover letter details in your Profile, then draft again.
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" aria-label="Dismiss draft reminder" onClick={() => dismissDraftNotice(opp.id)}>
              <X aria-hidden="true" />
            </Button>
          </Alert>
        )}
      </div>

      {/* REQ-CL-01: editor on the left, AI suggestions on the right. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card aria-labelledby="editor-heading" aria-busy={drafting} className="flex flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <CardTitle id="editor-heading" className="flex items-center gap-2 text-base">
              <FileText aria-hidden="true" className="size-4 text-primary" /> Your letter
            </CardTitle>
            <SaveIndicator state={save} updatedAt={letter?.updatedAt ?? null} />
          </div>
          {drafting ? (
            <LoopProgress progress={progress} startedAt={draftTask.startedAt} />
          ) : (
            <>
              <Label htmlFor="letter-editor" className="sr-only">
                Cover letter text
              </Label>
              <Textarea
                ref={textareaRef}
                id="letter-editor"
                value={content}
                onChange={(e) => onEdit(e.target.value)}
                onBlur={() => void flush()}
                rows={26}
                spellCheck
                placeholder={'Dear Hiring Manager,\n\nStart writing, or click “Generate Rough First Draft”.'}
                className="min-h-[32rem] flex-1 text-[0.9375rem] leading-7"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Button variant="ghost" size="sm" onClick={() => undoRedo('undo')} aria-label="Undo (Ctrl+Z)">
                  <Undo2 aria-hidden="true" /> Undo
                </Button>
                <Button variant="ghost" size="sm" onClick={() => undoRedo('redo')} aria-label="Redo (Ctrl+Y)">
                  <Redo2 aria-hidden="true" /> Redo
                </Button>
                <span className="ml-auto">
                  {countWords(letterBody(content)).toLocaleString()} words in the body · aim for {BODY_WORDS.idealMin}–
                  {BODY_WORDS.idealMax}
                </span>
              </div>
              {gates && <QualityChecks gates={gates} />}
              {qualityError && (
                <Alert tone="danger" className="mt-4">
                  <TriangleAlert aria-hidden="true" />
                  <span>
                    Couldn’t load the quality checks: {qualityError}{' '}
                    <Button variant="ghost" size="sm" onClick={loadQualityData}>
                      Try again
                    </Button>
                  </span>
                </Alert>
              )}
            </>
          )}
        </Card>

        <div className="space-y-6 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
          <ScorecardCard
            scorecard={letter?.scorecard ?? null}
            content={content}
            hasText={hasText}
            canScore={aiConfig.isReady && !busy}
            offerRescore={!!draftInfo?.reviewError}
            rescoring={rescoring}
            rescoreTask={rescoreTask}
            progressDetail={rescoring ? (progress?.detail ?? null) : null}
            suggestions={suggestions}
            onRescore={() => void startRescore()}
            onShowSuggestions={showSuggestionsFor}
            onProfile={() => onNavigate('profile')}
          />
          <SuggestionsPanel
            letter={letter}
            content={content}
            suggestions={suggestions}
            reviewing={reviewing}
            reviewTask={reviewTask}
            droppedCount={lastReview[opp.id]?.droppedCount ?? 0}
            onAccept={accept}
            onDismiss={dismiss}
            onRetry={() => void startReview()}
            onProfile={() => onNavigate('profile')}
            filter={filter}
            onFilter={setFilter}
          />
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ConfirmDialog
        open={confirmReplace}
        onOpenChange={setConfirmReplace}
        title="Replace your current letter?"
        description="A new rough draft will replace the text in the editor. Your current text will be lost, so copy anything you want to keep first."
        confirmLabel="Replace with new draft"
        destructive
        onConfirm={() => void startDraft()}
      />
    </div>
  )
}

/** The Guide's five pass/fail gates, updated live as the student edits (REQ-CLG-14–18). */
function QualityChecks({ gates }: { gates: GateResult[] }) {
  const passed = gates.filter((g) => g.ok).length
  return (
    <section aria-labelledby="quality-heading" className="mt-4 rounded-lg border border-border bg-surface-2 p-4">
      <h3 id="quality-heading" className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold">
        Quality checks
        <span className={passed === gates.length ? 'text-success' : 'text-warning'}>
          {passed} of {gates.length} passed
        </span>
      </h3>
      <ul className="space-y-2.5">
        {gates.map((g) => (
          <li key={g.id} className="flex gap-2.5 text-sm">
            {g.ok ? (
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            )}
            <div className="min-w-0 space-y-1">
              <p>
                <span className="font-medium">{g.label}</span>
                <span className="sr-only">{g.ok ? ': passed.' : ': needs attention.'}</span>
                <span className="text-muted-foreground"> · {g.detail}</span>
              </p>
              {g.id === 'copied' &&
                g.items.slice(0, 2).map((it, k) => (
                  <p key={`${k}-${it.text}`} className="border-l-2 border-warning pl-2 text-xs italic text-muted-foreground">
                    “{it.text}”
                  </p>
                ))}
              {g.id === 'banned' &&
                g.items.map((it, k) => (
                  <p key={`${k}-${it.text}`} className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">“{it.text}”</span>: {it.note}
                  </p>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SaveIndicator({ state, updatedAt }: { state: SaveState; updatedAt: string | null }) {
  const base = 'inline-flex items-center gap-1.5 text-xs font-medium'
  switch (state.kind) {
    case 'dirty':
      return (
        <span className={`${base} text-warning`}>
          <CircleDot aria-hidden="true" className="size-3.5" /> Unsaved changes
        </span>
      )
    case 'saving':
      return (
        <span className={`${base} text-muted-foreground`}>
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" /> Saving…
        </span>
      )
    case 'saved':
      return (
        <span className={`${base} text-success`}>
          <CheckCircle2 aria-hidden="true" className="size-3.5" /> Saved {formatTime(state.at)}
        </span>
      )
    case 'error':
      return (
        <span role="alert" className={`${base} text-danger`}>
          <TriangleAlert aria-hidden="true" className="size-3.5" /> Not saved: {state.message}
        </span>
      )
    default:
      return updatedAt ? (
        <span className={`${base} text-success`}>
          <CheckCircle2 aria-hidden="true" className="size-3.5" /> All changes saved
        </span>
      ) : null
  }
}

function TaskAlert({
  task,
  what,
  onRetry,
  onProfile
}: {
  task: TaskState | undefined
  what: string
  onRetry: () => void
  onProfile: () => void
}) {
  if (task?.status !== 'error') return null
  return (
    <Alert tone="danger">
      <TriangleAlert aria-hidden="true" />
      <div className="space-y-3">
        <p>{task.message}</p>
        {task.code === 'resume_missing' || task.code === 'profile_incomplete' ? (
          <Button size="sm" onClick={onProfile}>
            <UserRound aria-hidden="true" /> Go to Profile
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try the {what} again
          </Button>
        )}
      </div>
    </Alert>
  )
}

// --- Review loop progress and scorecard (REQ-CLG-19d, REQ-CLG-20–21) ----------------

const STEP_LABEL: Record<(typeof LETTER_STEPS)[number], { label: string; hint: string }> = {
  drafting: { label: 'Drafting', hint: 'Writing a first draft from your resume' },
  checking: { label: 'Checking', hint: 'Checking every claim and scoring the letter like a hiring manager' },
  revising: { label: 'Revising', hint: 'Fixing what the check found' },
  done: { label: 'Done', hint: 'Releasing the best version' }
}

/** The review loop's stages, fed by progress events from Main. Revising is skipped when nothing needs fixing. */
function LoopProgress({
  progress,
  startedAt
}: {
  progress: (LetterProgress & { stepStartedAt: number; reached: number }) | undefined
  startedAt: number
}) {
  const current = progress?.step ? LETTER_STEPS.indexOf(progress.step) : 0
  // Checking runs again after Revising; keep Revising marked done rather than stepping back.
  const reached = Math.max(current, progress?.reached ?? 0)
  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">Writing and reviewing your letter</p>
        <p className="text-sm text-muted-foreground">
          Total <Elapsed startedAt={startedAt} /> · usually 1–2 minutes
        </p>
      </div>
      <ol className="space-y-3">
        {LETTER_STEPS.map((step, i) => {
          const state = i === current ? 'active' : i < current || i <= reached ? 'done' : 'todo'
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
                  {STEP_LABEL[step].label}
                  <span className="sr-only">{state === 'done' ? ' (done)' : state === 'active' ? ' (in progress)' : ''}</span>
                  {state === 'active' && progress && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      <Elapsed startedAt={progress.stepStartedAt} />
                    </span>
                  )}
                </p>
                {state === 'active' && <p className="text-sm text-muted-foreground">{progress?.detail ?? STEP_LABEL[step].hint}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function revisedLine(sc: LetterScorecard): string {
  if (sc.rescored) return 'Rescored after your edits'
  const tries = sc.roundsRun ?? sc.revisions
  if (sc.revisions === 0) {
    return tries === 0 ? 'Reviewed · no revisions needed' : 'Reviewed · the first draft scored best, so it was kept'
  }
  return `Reviewed and revised ${sc.revisions === 1 ? 'once' : 'twice'}`
}

function ScorecardCard({
  scorecard: sc,
  content,
  hasText,
  canScore,
  offerRescore,
  rescoring,
  rescoreTask,
  progressDetail,
  suggestions,
  onRescore,
  onShowSuggestions,
  onProfile
}: {
  scorecard: LetterScorecard | null
  content: string
  hasText: boolean
  canScore: boolean
  /** Show Rescore even without edits, e.g. after the review loop stopped early. */
  offerRescore: boolean
  rescoring: boolean
  rescoreTask: TaskState | undefined
  progressDetail: string | null
  suggestions: LetterSuggestion[]
  onRescore: () => void
  onShowSuggestions: (c: SuggestionCategory) => void
  onProfile: () => void
}) {
  if (!sc && !hasText) return null
  const edited = !!sc && sc.scoredContent.trim() !== content.trim()
  const lowTotal = !!sc && sc.total < SCORE_TARGET.total
  const openFor = (c: SuggestionCategory) => suggestions.filter((s) => s.category === c && s.status === 'pending').length

  return (
    <Card aria-labelledby="scorecard-heading" aria-busy={rescoring}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <CardTitle id="scorecard-heading" className="flex items-center gap-2 text-base">
            <Gauge aria-hidden="true" className="size-4 text-primary" /> Scorecard
            {sc && (
              <Badge tone={lowTotal ? 'warning' : 'success'}>
                {sc.total}/16<span className="sr-only">{lowTotal ? ', below the 13 target' : ''}</span>
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {sc ? revisedLine(sc) : 'Score this letter the way a hiring manager would, and check every claim against your resume.'}
          </CardDescription>
        </div>
        {(edited || !sc || offerRescore) && hasText && (
          <Button size="sm" variant="secondary" onClick={onRescore} disabled={!canScore}>
            {rescoring ? <Loader2 aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
            {rescoring ? 'Scoring…' : sc ? 'Rescore' : 'Score this letter'}
          </Button>
        )}
      </div>

      <div className="space-y-3" aria-live="polite">
        <TaskAlert task={rescoreTask} what="scoring" onRetry={onRescore} onProfile={onProfile} />
        {rescoring && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" /> {progressDetail ?? 'Checking facts and scoring your letter'}…{' '}
            {rescoreTask?.status === 'running' && <Elapsed startedAt={rescoreTask.startedAt} />}
          </p>
        )}
        {edited && !rescoring && (
          <p className="text-xs text-muted-foreground">You’ve edited the letter since it was scored. Click Rescore to update.</p>
        )}
        {sc?.warning && (
          <Alert tone="warning">
            <TriangleAlert aria-hidden="true" />
            <span>{sc.warning}</span>
          </Alert>
        )}
      </div>

      {sc && (
        <div className="mt-3 space-y-4">
          <ul className="space-y-3">
            {sc.criteria.map((c) => {
              const weak = c.score < SCORE_TARGET.min
              const n = openFor(c.criterion)
              return (
                <li key={c.criterion} className="space-y-1 text-sm">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{RUBRIC_INFO[c.criterion].label}</span>
                    <span className={weak ? 'font-semibold text-warning' : c.score === 4 ? 'text-success' : 'text-muted-foreground'}>
                      {c.score}/4<span className="sr-only">{weak ? ', needs work' : ''}</span>
                    </span>
                  </p>
                  <p className="text-muted-foreground">{c.reason}</p>
                  {c.score < 4 && c.quote && (
                    <p className="border-l-2 border-warning pl-2 text-xs italic text-muted-foreground">“{c.quote}”</p>
                  )}
                  {c.score < 4 && c.fix && (
                    <p className="text-xs">
                      <span className="font-medium">Fix:</span> {c.fix}
                    </p>
                  )}
                  {c.score < 4 &&
                    (n > 0 ? (
                      <Button variant="ghost" size="sm" onClick={() => onShowSuggestions(c.criterion)}>
                        Show {n} suggestion{n === 1 ? '' : 's'} for this
                      </Button>
                    ) : (
                      weak && <p className="text-xs text-muted-foreground">Click Review &amp; Tailor Draft for suggested edits.</p>
                    ))}
                </li>
              )
            })}
          </ul>
          <div className="border-t border-border pt-3 text-sm">
            {sc.unsourcedClaims.length === 0 ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
                {sc.claimCount > 0
                  ? `All ${sc.claimCount} facts checked against your resume, profile and the posting.`
                  : 'No factual claims needed checking.'}
              </p>
            ) : (
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-medium text-warning">
                  <TriangleAlert aria-hidden="true" className="size-4" /> Not backed up by your resume or profile:
                </p>
                {sc.unsourcedClaims.map((claim, k) => (
                  <p key={`${k}-${claim}`} className="border-l-2 border-warning pl-2 text-xs text-muted-foreground">
                    {claim}
                  </p>
                ))}
                <p className="text-xs text-muted-foreground">Remove these or reword them to what you can back up.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

// --- Suggestions (REQ-CL-03, REQ-CL-05) --------------------------------------------

const CATEGORY_TONE: Record<SuggestionCategory, 'info' | 'success' | 'neutral' | 'warning'> = {
  specificity: 'info',
  proof: 'success',
  voice: 'warning',
  structure: 'neutral'
}

function SuggestionsPanel({
  letter,
  content,
  suggestions,
  reviewing,
  reviewTask,
  droppedCount,
  onAccept,
  onDismiss,
  onRetry,
  onProfile,
  filter,
  onFilter
}: {
  letter: CoverLetter | null
  content: string
  suggestions: LetterSuggestion[]
  reviewing: boolean
  reviewTask: TaskState | undefined
  droppedCount: number
  onAccept: (s: LetterSuggestion) => void
  onDismiss: (s: LetterSuggestion) => void
  onRetry: () => void
  onProfile: () => void
  filter: SuggestionCategory | 'All'
  onFilter: (f: SuggestionCategory | 'All') => void
}) {

  // An applied suggestion whose edit was undone shows as open again.
  const view = suggestions.map((s) => {
    const undone = s.status === 'applied' && content.includes(s.original) && !content.includes(s.replacement)
    return { s, status: undone ? 'pending' : s.status, stale: !content.includes(s.original) }
  })
  const open = view.filter((v) => v.status === 'pending')
  const applied = view.filter((v) => v.status === 'applied')
  const shown = open.filter((v) => filter === 'All' || v.s.category === filter)

  return (
    <Card aria-labelledby="suggestions-heading" aria-busy={reviewing}>
      <div className="mb-3 space-y-1">
        <CardTitle id="suggestions-heading" className="flex items-center gap-2 text-base">
          <Sparkles aria-hidden="true" className="size-4 text-primary" /> Review suggestions
          {open.length > 0 && <Badge tone="info">{open.length} open</Badge>}
        </CardTitle>
        <CardDescription>
          Click <strong>Review & Tailor Draft</strong> for edits grounded in your resume and this firm. Nothing changes
          until you accept it.
        </CardDescription>
      </div>

      <TaskAlert task={reviewTask} what="review" onRetry={onRetry} onProfile={onProfile} />

      {reviewing ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Reviewing your letter…{' '}
            {reviewTask?.status === 'running' && <Elapsed startedAt={reviewTask.startedAt} />}
          </p>
          <SkeletonCards count={3} />
        </div>
      ) : suggestions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {letter?.content.trim() ? 'No suggestions yet.' : 'Write or generate a draft first, then ask for a review.'}
        </p>
      ) : (
        <div className="space-y-4">
          {droppedCount > 0 && (
            <p className="text-xs text-muted-foreground">
              {droppedCount} suggestion{droppedCount === 1 ? ' was' : 's were'} left out because {droppedCount === 1 ? 'it' : 'they'} didn’t match your
              letter or failed a quality check (an unsupported claim, copied resume wording or a banned phrase).
            </p>
          )}
          <div role="group" aria-label="Filter suggestions by category" className="flex flex-wrap gap-1.5">
            {(['All', ...SUGGESTION_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={filter === c}
                onClick={() => onFilter(c)}
                className="rounded-full border border-input px-3 py-1 text-xs font-medium text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-soft-foreground"
              >
                {c === 'All' ? 'All' : RUBRIC_INFO[c].short}
              </button>
            ))}
          </div>

          {shown.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {open.length === 0 ? 'All suggestions handled. Run another review after your next edits.' : 'No open suggestions in this category.'}
            </p>
          )}
          <ul className="space-y-3">
            {shown.map(({ s, stale }) => (
              <li key={s.id} className="space-y-3 rounded-lg border border-border p-4">
                <Badge tone={CATEGORY_TONE[s.category] ?? 'neutral'}>{RUBRIC_INFO[s.category]?.label ?? s.category}</Badge>
                <div className="space-y-2 text-sm">
                  <p>
                    <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Replace</span>
                    <span className="text-muted-foreground line-through decoration-danger/60">{s.original}</span>
                  </p>
                  <p>
                    <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">With</span>
                    {s.replacement ? (
                      <span className="rounded bg-success-soft px-1">{s.replacement}</span>
                    ) : (
                      <em className="text-muted-foreground">(remove this text)</em>
                    )}
                  </p>
                  <p className="text-muted-foreground">{s.rationale}</p>
                </div>
                {stale && (
                  <p className="text-xs text-warning">This text has changed since the review, so it can’t be applied automatically.</p>
                )}
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => onAccept(s)} disabled={stale}>
                    <Check aria-hidden="true" /> Accept
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onDismiss(s)}>
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {applied.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="size-3.5 text-success" /> {applied.length} applied · use Undo to
              reverse an edit
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
