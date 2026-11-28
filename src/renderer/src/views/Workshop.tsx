import * as React from 'react'
import {
  Check,
  CheckCircle2,
  CircleDot,
  Circle,
  Info,
  ListChecks,
  TextCursorInput,
  Download,
  FileText,
  Loader2,
  Redo2,
  Search,
  Sparkles,
  TriangleAlert,
  Undo2,
  UserRound,
  WandSparkles,
  X
} from 'lucide-react'
import type { CoverLetter, ExportFormat, LetterSuggestion, Opportunity, SuggestionCategory } from '@shared/types'
import { SUGGESTION_CATEGORIES } from '@shared/types'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { cn, formatTime } from '@/lib/utils'
import { checkLetter, findPlaceholders, type LetterCheck } from '@/lib/letter-checks'
import {
  clearTask,
  dismissDraftNotice,
  ensureLoaded,
  generateDraft,
  loadLetter,
  reviewLetter,
  storeSavedLetter,
  taskKeys,
  useDiscoverState,
  type TaskState
} from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardTitle, Label, Textarea } from '@/components/ui/primitives'
import { CheckboxField, ConfirmDialog, SelectField } from '@/components/ui/radix'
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
          <h1 className="text-2xl font-semibold tracking-tight">Cover Letter Workshop</h1>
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
            Save an opportunity in Discover first. Each cover letter is linked to one opportunity.
          </p>
          <Button size="sm" onClick={() => onNavigate('discover')}>
            <Search aria-hidden="true" /> Go to Discover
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

const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0)

function LetterWorkspace({ opp, onNavigate }: { opp: Opportunity; onNavigate: Nav }) {
  const { aiConfig } = useApp()
  const { letters, letterRev, tasks, lastDraft, lastReview } = useDiscoverState()
  const letter = letters[opp.id]
  const rev = letterRev[opp.id] ?? 0
  const draftTask = tasks[taskKeys.draft(opp.id)]
  const reviewTask = tasks[taskKeys.review(opp.id)]
  const drafting = draftTask?.status === 'running'
  const reviewing = reviewTask?.status === 'running'

  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const [content, setContent] = React.useState(letter?.content ?? '')
  const [save, setSave] = React.useState<SaveState>({ kind: 'idle' })
  const [confirmReplace, setConfirmReplace] = React.useState(false)
  const [announcement, setAnnouncement] = React.useState('')
  const [bullets, setBullets] = React.useState(false)
  const [pendingExport, setPendingExport] = React.useState<ExportFormat | null>(null)
  const [resume, setResume] = React.useState<string | null>(null)

  React.useEffect(() => {
    call(window.api.documents.list())
      .then((docs) => setResume(docs.find((d) => d.type === 'master_resume')?.extractedText ?? null))
      .catch(() => setResume(null))
  }, [])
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
    void generateDraft(opp.id, { bullets })
  }
  const startReview = async () => {
    clearTask(taskKeys.review(opp.id))
    await flush()
    void reviewLetter(opp.id)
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

  /** Selects the next "[Add: …]" placeholder after the cursor (wrapping around). */
  const nextPlaceholder = () => {
    const ta = textareaRef.current
    if (!ta) return
    const all = findPlaceholders(ta.value)
    if (!all.length) return
    const next = all.find((p) => p.start >= ta.selectionEnd) ?? all[0]
    ta.focus()
    ta.setSelectionRange(next.start, next.end)
    setAnnouncement(`Selected placeholder: ${next.text.slice(6, -1).trim()}. Type to replace it.`)
  }

  // --- Export (REQ-CL-07) -----------------------------------------------------------
  const exportAs = async (format: ExportFormat, confirmed = false) => {
    const holes = findPlaceholders(textareaRef.current?.value ?? content).length
    if (holes > 0 && !confirmed) {
      setPendingExport(format)
      return
    }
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
  const placeholderCount = findPlaceholders(content).length
  const checks = hasText ? checkLetter(content, opp, resume) : []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ListingBadge type={opp.listingType} />
        <p className="text-sm text-muted-foreground">
          {opp.dossier ? 'Uses your Master Resume and this firm’s dossier.' : 'Uses your Master Resume and the saved job details.'}
          {!opp.dossier && ' Generate a Firm Dossier in Discover for a more tailored draft.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => (hasText ? setConfirmReplace(true) : void startDraft())}
          disabled={!aiConfig.isReady || drafting || reviewing}
        >
          {drafting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <WandSparkles aria-hidden="true" />}
          {drafting ? 'Writing draft…' : 'Generate Rough First Draft'}
        </Button>
        <CheckboxField
          id="draft-bullets"
          label="Bullet points for qualifications"
          checked={bullets}
          onCheckedChange={setBullets}
        />
        <Button
          variant="secondary"
          onClick={() => void startReview()}
          disabled={!aiConfig.isReady || !hasText || drafting || reviewing}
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
              <p className="font-medium">This is a rough first draft. Make it yours before you send it.</p>
              <p>
                Read every sentence, check that everything is true, and rewrite anything that doesn’t sound like you.
                Hiring managers can tell when a letter is generic.
              </p>
              {placeholderCount > 0 && (
                <p>
                  <strong>Fill in the blanks:</strong> wherever your resume didn’t have a detail, the draft leaves an{' '}
                  <code className="rounded-md bg-surface-2 px-1">[Add: …]</code> placeholder instead of guessing. Use{' '}
                  <strong>Next placeholder</strong> below the editor to jump to each one.
                </p>
              )}
              {draftInfo.unsupportedTerms.length > 0 && (
                <p>
                  <strong>Check these:</strong> the draft mentions {draftInfo.unsupportedTerms.join(', ')}, which{' '}
                  {draftInfo.unsupportedTerms.length === 1 ? 'isn’t' : 'aren’t'} in your Master Resume. Remove{' '}
                  {draftInfo.unsupportedTerms.length === 1 ? 'it' : 'them'} unless you can back {draftInfo.unsupportedTerms.length === 1 ? 'it' : 'them'} up.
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
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Writing a draft from your resume…{' '}
                <Elapsed startedAt={draftTask.startedAt} />
              </p>
              <SkeletonCards count={2} />
            </div>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={nextPlaceholder}
                  disabled={placeholderCount === 0}
                  className={cn(placeholderCount > 0 && 'text-warning')}
                >
                  <TextCursorInput aria-hidden="true" />
                  {placeholderCount > 0 ? `Next placeholder (${placeholderCount})` : 'No placeholders'}
                </Button>
                <span className="ml-auto">{words(content).toLocaleString()} words · aim for 250–350</span>
              </div>
            </>
          )}
        </Card>

        <div className="space-y-6 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          {checks.length > 0 && <FrameworkChecklist checks={checks} />}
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

      <ConfirmDialog
        open={pendingExport !== null}
        onOpenChange={(open) => !open && setPendingExport(null)}
        title="Your letter still has placeholders"
        description={`There ${placeholderCount === 1 ? 'is 1 [Add: …] placeholder' : `are ${placeholderCount} [Add: …] placeholders`} left in the letter. Fill them in or delete them before sending. Export anyway?`}
        confirmLabel="Export anyway"
        onConfirm={() => {
          const format = pendingExport
          setPendingExport(null)
          if (format) void exportAs(format, true)
        }}
      />
    </div>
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
        {task.code === 'resume_missing' ? (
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

// --- Suggestions (REQ-CL-03, REQ-CL-05) --------------------------------------------

const CATEGORY_TONE: Record<SuggestionCategory, 'info' | 'success' | 'neutral' | 'warning'> = {
  'Firm-Specific': 'info',
  'Technical Fit': 'success',
  Clarity: 'neutral',
  Tone: 'warning'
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
  onProfile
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
}) {
  const [filter, setFilter] = React.useState<SuggestionCategory | 'All'>('All')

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
              letter or added claims your resume doesn’t support.
            </p>
          )}
          <div role="group" aria-label="Filter suggestions by category" className="flex flex-wrap gap-1.5">
            {(['All', ...SUGGESTION_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={filter === c}
                onClick={() => setFilter(c)}
                className="rounded-full border border-input px-3 py-1 text-xs font-medium text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-soft-foreground"
              >
                {c}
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
              <li key={s.id} className="space-y-3 rounded-2xl border border-border bg-surface-2 p-4">
                <Badge tone={CATEGORY_TONE[s.category]}>{s.category}</Badge>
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

// --- Framework checklist (ASCE + engineering career centers) ------------------------

function FrameworkChecklist({ checks }: { checks: LetterCheck[] }) {
  const done = checks.filter((c) => c.status === 'ok').length
  return (
    <Card aria-labelledby="checklist-heading">
      <div className="mb-3 space-y-1">
        <CardTitle id="checklist-heading" className="flex items-center gap-2 text-base">
          <ListChecks aria-hidden="true" className="size-4 text-primary" /> Letter checklist
          <Badge tone={done === checks.length ? 'success' : 'neutral'}>
            {done}/{checks.length}
          </Badge>
        </CardTitle>
        <CardDescription>
          Based on ASCE’s civil engineering cover letter tips and engineering career center guides. Updates as you type.
        </CardDescription>
      </div>
      <ul className="space-y-2.5">
        {checks.map((c) => (
          <li key={c.id} className="flex gap-2 text-sm">
            {c.status === 'ok' ? (
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            ) : c.status === 'info' ? (
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            ) : (
              <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            )}
            <span>
              <span className="font-medium">{c.label}</span>
              <span className="sr-only">{c.status === 'ok' ? ': done.' : c.status === 'info' ? ': could be better.' : ': needs work.'}</span>
              {c.status !== 'ok' && <span className="block text-muted-foreground">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
