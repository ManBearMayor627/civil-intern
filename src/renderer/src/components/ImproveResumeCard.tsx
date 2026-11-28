import * as React from 'react'
import { Check, ClipboardCopy, HelpCircle, Loader2, Sparkles, TriangleAlert, X } from 'lucide-react'
import type { Opportunity, ResumeChangeStatus, ResumePlan, ResumePlanItem } from '@shared/types'
import { useApp } from '@/app-context'
import { ApiError, call, errorMessage } from '@/lib/api'
import { ensureLoaded, useDiscoverState } from '@/lib/discover-store'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardHeader, CardTitle, Label } from '@/components/ui/primitives'
import { CheckboxField, SelectField } from '@/components/ui/radix'
import { Elapsed } from '@/components/research'
import { StarsDisplay, STARS_EXPLAINED } from '@/components/Stars'

const ALL = 'All'
const MAX_POSTINGS = 4
/** When a run started, for the elapsed timer (outside the component: it's only used in handlers). */
const now = () => Date.now()

/** Highest stars first (unrated last), then the most recently saved (REQ-RES-05). */
function byStarsThenNewest(a: Opportunity, b: Opportunity): number {
  return (b.stars ?? 0) - (a.stars ?? 0) || b.createdAt.localeCompare(a.createdAt)
}

const versionName = (target: string) => (target === ALL ? 'your Master Resume' : `your ${target} resume`)

/**
 * REQ-RES-05–10: suggestions for one sub-discipline version of the resume, learned from that
 * sub-discipline's top-starred postings. Accepted suggestions go on a to-do list; the resume
 * text in the app never changes here.
 */
export function ImproveResumeCard({ hasResume }: { hasResume: boolean }) {
  const { aiConfig } = useApp()
  const { opportunities } = useDiscoverState()
  const [plans, setPlans] = React.useState<ResumePlan[] | null>(null)
  const [target, setTarget] = React.useState<string>('')
  const [picked, setPicked] = React.useState<string[] | null>(null)
  const [running, setRunning] = React.useState<number | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [dropped, setDropped] = React.useState(0)
  const [copied, setCopied] = React.useState(false)
  const targetRef = React.useRef('')

  React.useEffect(() => {
    void ensureLoaded()
    call(window.api.resume.getPlans())
      .then(setPlans)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const disciplines = React.useMemo(
    () => [...new Set((opportunities ?? []).map((o) => o.subDiscipline).filter((d): d is string => !!d))].sort(),
    [opportunities]
  )
  const current = target || disciplines[0] || ALL
  const candidates = React.useMemo(
    () => (opportunities ?? []).filter((o) => current === ALL || o.subDiscipline === current).sort(byStarsThenNewest),
    [opportunities, current]
  )
  // Only postings that still exist (one may have been removed in My Applications).
  const chosen = (picked ?? candidates.slice(0, MAX_POSTINGS).map((o) => o.id)).filter((id) => candidates.some((o) => o.id === id))
  const plan = plans?.find((p) => p.target === current) ?? null
  React.useEffect(() => {
    targetRef.current = current
  }, [current])

  const choose = (t: string) => {
    setTarget(t)
    setPicked(null)
    setDropped(0)
    setError(null)
  }
  const toggle = (id: string, on: boolean) => {
    const next = on ? [...chosen, id] : chosen.filter((x) => x !== id)
    setPicked(next.slice(0, MAX_POSTINGS))
  }

  const run = async () => {
    setError(null)
    setRunning(now())
    try {
      const r = await call(window.api.resume.improve({ target: current, opportunityIds: chosen }))
      setPlans((ps) => [r.plan, ...(ps ?? []).filter((p) => p.target !== r.plan.target)])
      // Show the count only if the student is still looking at the same resume.
      if (targetRef.current === r.plan.target) setDropped(r.droppedCount)
    } catch (err) {
      setError(err instanceof ApiError && err.error.code === 'resume_missing' ? 'Upload your Master Resume above first.' : errorMessage(err))
    } finally {
      setRunning(null)
    }
  }

  const setStatus = async (item: ResumePlanItem, status: ResumeChangeStatus) => {
    try {
      const next = await call(window.api.resume.setItemStatus(current, item.id, status))
      setPlans((ps) => (ps ?? []).map((p) => (p.target === next.target ? next : p)))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const suggested = plan?.items.filter((i) => i.status === 'suggested') ?? []
  const todo = plan?.items.filter((i) => i.status === 'todo' || i.status === 'done') ?? []
  const open = todo.filter((i) => i.status === 'todo').length

  const copyList = async () => {
    const lines = todo
      .filter((i) => i.status === 'todo')
      .map((i, n) => `${n + 1}. ${i.kind}: "${i.original}"\n   → ${i.change || 'Remove it.'}`)
    try {
      await call(window.api.clipboard.writeText(`Changes for ${versionName(current)}:\n\n${lines.join('\n\n')}`))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Couldn’t copy to the clipboard. Please try again.')
    }
  }

  return (
    <Card aria-labelledby="improve-heading" aria-busy={running !== null}>
      <CardHeader>
        <CardTitle id="improve-heading" className="flex items-center gap-2">
          <Sparkles aria-hidden="true" className="size-5 text-primary" /> Improve my resume
        </CardTitle>
        <CardDescription>
          <strong className="text-foreground">Get your resume ready for each kind of job.</strong> The app suggests
          changes; you make them in your own resume file. It never edits your resume.
        </CardDescription>
      </CardHeader>

      <details className="group mb-5 rounded-lg border border-border">
        <summary className="flex cursor-pointer items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <HelpCircle aria-hidden="true" className="size-4 text-muted-foreground" />
          How this works
        </summary>
        <div className="space-y-3 border-t border-border px-4 py-3 text-sm">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <strong>Make a copy of your resume for this sub-discipline</strong>, for example <code>Resume_Water.docx</code>.
              Your Master Resume stays as it is.
            </li>
            <li>
              <strong>Pick the sub-discipline and click Get suggestions.</strong> The app learns from your top-starred saved
              postings in it (up to 4) and suggests what to move up, emphasize, reword or cut.
            </li>
            <li>
              <strong>Add the ones you like to your to-do list.</strong> Nothing changes yet.
            </li>
            <li>
              <strong>Make the changes in your copy</strong>, ticking each one off. <em>Copy my to-do list</em> helps.
            </li>
            <li>
              <strong>Use that copy when you apply.</strong> Note which file you sent under <em>Resume sent</em> on the
              posting.
            </li>
          </ol>
          <p className="text-muted-foreground">
            Suggestions only rearrange or reword what’s already on your Master Resume. They never add skills or experience,
            so every version stays true.
          </p>
          <p className="text-muted-foreground">
            Choosing <em>All my postings</em> improves the Master Resume itself. Upload it again after editing, and the app
            ticks off the changes it can see.
          </p>
        </div>
      </details>

      {!hasResume ? (
        <p className="text-sm text-muted-foreground">Upload your Master Resume above to get suggestions.</p>
      ) : opportunities && opportunities.length === 0 ? (
        <p className="text-sm text-muted-foreground">Save a few postings in Find Internships first. Suggestions are learned from them.</p>
      ) : (
        <div className="space-y-5">
          <div className="max-w-sm space-y-2">
            <Label htmlFor="improve-target">Improve it for</Label>
            <SelectField
              id="improve-target"
              value={current}
              onValueChange={choose}
              placeholder="Choose a sub-discipline"
              options={[...disciplines.map((d) => ({ value: d, label: d })), { value: ALL, label: 'All my postings (Master Resume)' }]}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Learn from up to {MAX_POSTINGS} postings{' '}
              <span className="font-normal text-muted-foreground">({chosen.length} chosen)</span>
            </legend>
            <p className="text-xs text-muted-foreground">{STARS_EXPLAINED}</p>
            {candidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">Save a posting in this sub-discipline first.</p>
            ) : (
              <ul className="space-y-2">
                {candidates.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-3">
                    <CheckboxField
                      id={`improve-${o.id}`}
                      label={`${o.roleTitle} · ${o.companyName}`}
                      checked={chosen.includes(o.id)}
                      onCheckedChange={(on) => toggle(o.id, on)}
                    />
                    <StarsDisplay value={o.stars} byStudent={o.starsByStudent} />
                  </li>
                ))}
              </ul>
            )}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void run()} disabled={!aiConfig.isReady || running !== null || chosen.length === 0}>
              {running !== null ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Sparkles aria-hidden="true" />}
              {running !== null ? 'Reading your resume and postings…' : 'Get suggestions'}
            </Button>
            {running !== null && <Elapsed startedAt={running} />}
            {!aiConfig.isReady && <span className="text-sm text-muted-foreground">Set up an AI provider in Settings first.</span>}
          </div>

          <div aria-live="polite" className="space-y-3">
            {error && (
              <Alert tone="danger">
                <TriangleAlert aria-hidden="true" />
                <span>{error}</span>
              </Alert>
            )}
            {dropped > 0 && (
              <p className="text-xs text-muted-foreground">
                {dropped} suggestion{dropped === 1 ? ' was' : 's were'} left out because {dropped === 1 ? 'it' : 'they'} didn’t match your
                resume’s text or would have added something it doesn’t show.
              </p>
            )}
          </div>

          {suggested.length > 0 && (
            <section aria-labelledby="improve-suggested" className="space-y-3">
              <h3 id="improve-suggested" className="flex items-center gap-2 text-sm font-semibold">
                New suggestions <Badge tone="info">{suggested.length}</Badge>
              </h3>
              <ul className="space-y-3">
                {suggested.map((i) => (
                  <li key={i.id} className="space-y-2 rounded-lg border border-border p-3 text-sm">
                    <ChangeBody item={i} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => void setStatus(i, 'todo')}>
                        <Check aria-hidden="true" /> Add to to-do list
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void setStatus(i, 'dismissed')}>
                        <X aria-hidden="true" /> Dismiss
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {todo.length > 0 && (
            <section aria-labelledby="improve-todo" className="space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="improve-todo" className="text-sm font-semibold">
                  To-do list for {versionName(current)}{' '}
                  <span className="font-normal text-muted-foreground">
                    · {open === 0 ? 'all done' : `${open} change${open === 1 ? '' : 's'} to make in your file`}
                  </span>
                </h3>
                <Button size="sm" variant="secondary" onClick={() => void copyList()} disabled={open === 0}>
                  <ClipboardCopy aria-hidden="true" /> {copied ? 'Copied' : 'Copy my to-do list'}
                </Button>
              </div>
              <ul className="space-y-2">
                {todo.map((i) => (
                  <li key={i.id} className="rounded-lg border border-border p-3">
                    <CheckboxField
                      id={`todo-${i.id}`}
                      checked={i.status === 'done'}
                      onCheckedChange={(done) => void setStatus(i, done ? 'done' : 'todo')}
                      label={
                        <span className={`block ${i.status === 'done' ? 'text-muted-foreground line-through' : ''}`}>
                          <ChangeBody item={i} />
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {current === ALL
                  ? 'Tick items off as you edit your resume file, then upload it again above. Changes the app can see in your new upload are ticked off for you.'
                  : `Tick items off as you edit your own ${current} resume file. The app keeps only your Master Resume, so it can’t see this version.`}
              </p>
            </section>
          )}
        </div>
      )}
    </Card>
  )
}

function ChangeBody({ item }: { item: ResumePlanItem }) {
  return (
    <span className="block space-y-1">
      <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.kind}</span>
      <span className="block">“{item.original}”</span>
      <span className="block font-medium">→ {item.change || 'Remove this.'}</span>
      <span className="block text-muted-foreground">{item.reason}</span>
      {item.pattern && <span className="block text-xs text-primary">{item.pattern}</span>}
    </span>
  )
}
