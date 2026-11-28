/**
 * Renderer-side cache of opportunities, the last discovery run, and in-flight AI tasks.
 * Lives at module level so long AI requests keep their progress when the user switches views.
 */
import * as React from 'react'
import type {
  CoverLetter,
  DiscoveryInput,
  DiscoveryProgress,
  DiscoveryRun,
  DraftResult,
  LetterProgress,
  ManualImportInput,
  Opportunity,
  OpportunityPatch,
  ReviewResult
} from '@shared/types'
import { LETTER_STEPS } from '@shared/types'
import { ApiError, call, errorMessage } from '@/lib/api'

export type TaskState =
  | { status: 'running'; startedAt: number }
  | { status: 'error'; message: string; code: string | null }

interface State {
  opportunities: Opportunity[] | null
  /** Saved searches, most recently run first (one per sub-discipline and city). */
  history: DiscoveryRun[] | null
  /** The saved search whose results are on screen. */
  selectedRunId: string | null
  /** What the running search is for, so its card can show progress. */
  runningInput: DiscoveryInput | null
  /** The most recent search started from this page, so "Try again" retries exactly that one. */
  lastInput: DiscoveryInput | null
  loadError: string | null
  tasks: Record<string, TaskState | undefined>
  /** Cover letters by opportunity id; undefined = not loaded yet, null = none saved. */
  letters: Record<string, CoverLetter | null | undefined>
  /** Bumped whenever a letter's text is replaced from outside the editor (load, AI draft). */
  letterRev: Record<string, number>
  lastDraft: Record<string, DraftResult | undefined>
  lastReview: Record<string, ReviewResult | undefined>
  /**
   * Live step of a running discovery search (from Main), when that step began and when the
   * search began. Set even if this page didn't start the search, e.g. after a reload.
   */
  discoveryProgress: (DiscoveryProgress & { stepStartedAt: number; startedAt: number }) | null
  /** Live stage of a cover letter's review loop, by opportunity id (REQ-CLG-19d). */
  letterProgress: Record<string, (LetterProgress & { stepStartedAt: number; reached: number }) | undefined>
}

let state: State = {
  opportunities: null,
  history: null,
  selectedRunId: null,
  runningInput: null,
  lastInput: null,
  loadError: null,
  tasks: {},
  letters: {},
  letterRev: {},
  lastDraft: {},
  lastReview: {},
  discoveryProgress: null,
  letterProgress: {}
}
const listeners = new Set<() => void>()

function set(patch: Partial<State>): void {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDiscoverState(): State {
  return React.useSyncExternalStore(subscribe, () => state)
}

export const taskKeys = {
  discovery: 'discovery',
  dossier: (id: string) => `dossier:${id}`,
  fit: (id: string) => `fit:${id}`,
  draft: (id: string) => `draft:${id}`,
  requirements: (id: string) => `req:${id}`,
  link: (id: string) => `link:${id}`,
  review: (id: string) => `review:${id}`,
  rescore: (id: string) => `rescore:${id}`,
  tailor: (id: string) => `tailor:${id}`
}

function setTask(key: string, task: TaskState | undefined): void {
  set({ tasks: { ...state.tasks, [key]: task } })
}

export function clearTask(key: string): void {
  if (state.tasks[key]?.status === 'error') setTask(key, undefined)
}

/** Runs an AI request once per key, tracking progress and errors in the store. */
async function runTask<T>(key: string, fn: () => Promise<T>, onDone: (value: T) => void): Promise<boolean> {
  if (state.tasks[key]?.status === 'running') return false
  setTask(key, { status: 'running', startedAt: Date.now() })
  try {
    const value = await fn()
    onDone(value)
    setTask(key, undefined)
    return true
  } catch (err) {
    setTask(key, {
      status: 'error',
      message: errorMessage(err),
      code: err instanceof ApiError ? err.error.code : null
    })
    return false
  }
}

function upsert(opp: Opportunity): void {
  const list = state.opportunities ?? []
  const exists = list.some((o) => o.id === opp.id)
  set({ opportunities: exists ? list.map((o) => (o.id === opp.id ? opp : o)) : [opp, ...list] })
}

let loading: Promise<void> | null = null

/** Loads saved opportunities and the last discovery run once per session. */
export function ensureLoaded(): Promise<void> {
  if (state.opportunities) return Promise.resolve()
  loading ??= Promise.all([call(window.api.opportunities.list()), call(window.api.discovery.history())])
    .then(([opportunities, history]) =>
      set({ opportunities, history, selectedRunId: state.selectedRunId ?? history[0]?.id ?? null, loadError: null })
    )
    .catch((err) => set({ loadError: errorMessage(err) }))
    .finally(() => {
      loading = null
    })
  return loading
}

/** Same limit as Main's opportunityService.MAX_SAVED_SEARCHES. */
const MAX_SAVED_SEARCHES = 12

// Main pushes each step of a running search; keep it here so it survives switching views.
window.api.discovery.onProgress((p) => {
  const prev = state.discoveryProgress
  set({
    discoveryProgress: p
      ? {
          ...p,
          stepStartedAt: prev?.step === p.step ? prev.stepStartedAt : Date.now(),
          startedAt: prev?.startedAt ?? Date.now()
        }
      : null
  })
  // A search ended. Reload the saved searches so its card appears even if this page didn't
  // start it (for example, the window was reloaded mid-search).
  if (!p && state.tasks[taskKeys.discovery]?.status !== 'running') {
    call(window.api.discovery.history())
      .then((history) => {
        const newest = history[0]?.id ?? null
        const known = new Set((state.history ?? []).map((r) => `${r.id}@${r.searchedAt}`))
        const changed = history[0] && !known.has(`${history[0].id}@${history[0].searchedAt}`)
        set({ history, selectedRunId: changed ? newest : (state.selectedRunId ?? newest) })
      })
      .catch(() => {})
  }
})

// If a search is already running when this page loads (e.g. after a reload), show it now
// rather than waiting for its next step.
call(window.api.discovery.getProgress())
  .then((p) => {
    if (p && !state.discoveryProgress) set({ discoveryProgress: { ...p, stepStartedAt: Date.now(), startedAt: Date.now() } })
  })
  .catch(() => {})

export async function runDiscovery(input: DiscoveryInput): Promise<boolean> {
  set({ runningInput: input, lastInput: input })
  try {
    return await runTask(
      taskKeys.discovery,
      () => call(window.api.discovery.run(input)),
      (run) =>
        set({
          // Main keeps MAX_SAVED_SEARCHES (12); trim the same way so no card outlives its data.
          history: [run, ...(state.history ?? []).filter((r) => r.id !== run.id)].slice(0, MAX_SAVED_SEARCHES),
          selectedRunId: run.id
        })
    )
  } finally {
    set({ runningInput: null })
  }
}

/** Shows a saved search's results. */
export function selectRun(id: string): void {
  set({ selectedRunId: id })
}

/** Removes a saved search from the list. Saved opportunities stay in My Applications. */
export async function removeRun(id: string): Promise<void> {
  const history = await call(window.api.discovery.removeRun(id))
  set({ history, selectedRunId: state.selectedRunId === id ? (history[0]?.id ?? null) : state.selectedRunId })
}

/** Applies a change to every result in every saved search. */
function mapItems(fn: (i: DiscoveryRun['items'][number]) => DiscoveryRun['items'][number]): DiscoveryRun[] | null {
  return state.history && state.history.map((r) => ({ ...r, items: r.items.map(fn) }))
}

export async function saveDiscovered(key: string): Promise<Opportunity> {
  const opp = await call(window.api.discovery.save(key))
  upsert(opp)
  set({ history: mapItems((i) => (i.key === key ? { ...i, savedOpportunityId: opp.id } : i)) })
  return opp
}

export async function createManual(input: ManualImportInput): Promise<Opportunity> {
  const opp = await call(window.api.opportunities.createManual(input))
  upsert(opp)
  return opp
}

export async function removeOpportunity(id: string): Promise<void> {
  await call(window.api.opportunities.remove(id))
  set({
    opportunities: (state.opportunities ?? []).filter((o) => o.id !== id),
    history: mapItems((i) => (i.savedOpportunityId === id ? { ...i, savedOpportunityId: null } : i))
  })
}

export function generateDossier(id: string): Promise<boolean> {
  return runTask(taskKeys.dossier(id), () => call(window.api.opportunities.generateDossier(id)), upsert)
}

// --- Cover letters (Milestone 4) ---------------------------------------------------

function putLetter(id: string, letter: CoverLetter | null, replaceText: boolean): void {
  set({
    letters: { ...state.letters, [id]: letter },
    letterRev: replaceText ? { ...state.letterRev, [id]: (state.letterRev[id] ?? 0) + 1 } : state.letterRev
  })
}

export async function loadLetter(id: string): Promise<void> {
  if (state.letters[id] !== undefined) return
  try {
    putLetter(id, await call(window.api.coverLetters.get(id)), true)
  } catch {
    putLetter(id, null, true)
  }
}

/** Records an autosave result without touching the editor's text. */
export function storeSavedLetter(letter: CoverLetter): void {
  putLetter(letter.opportunityId, letter, false)
}

export function generateDraft(id: string): Promise<boolean> {
  return runTask(taskKeys.draft(id), () => call(window.api.coverLetters.generateDraft(id)), (r) => {
    putLetter(id, r.letter, true)
    set({ lastDraft: { ...state.lastDraft, [id]: r } })
    void refreshOpportunity(id)
  })
}

export function reviewLetter(id: string): Promise<boolean> {
  return runTask(taskKeys.review(id), () => call(window.api.coverLetters.review(id)), (r) => {
    putLetter(id, r.letter, false)
    set({ lastReview: { ...state.lastReview, [id]: r } })
  })
}

/** REQ-CLG-20a: rescore the saved text; the editor's text is untouched. */
export function rescoreLetter(id: string): Promise<boolean> {
  return runTask(taskKeys.rescore(id), () => call(window.api.coverLetters.rescore(id)), (letter) => putLetter(id, letter, false))
}

// Main pushes each stage of a running review loop.
window.api.coverLetters.onProgress((p) => {
  const prev = state.letterProgress[p.opportunityId]
  set({
    letterProgress: {
      ...state.letterProgress,
      [p.opportunityId]: p.step
        ? {
            ...p,
            stepStartedAt: prev?.step === p.step && prev.detail === p.detail ? prev.stepStartedAt : Date.now(),
            // Furthest stage so far, so the list doesn't step back when Checking runs again.
            reached: Math.max(prev?.reached ?? 0, LETTER_STEPS.indexOf(p.step))
          }
        : undefined
    }
  })
})

export function dismissDraftNotice(id: string): void {
  set({ lastDraft: { ...state.lastDraft, [id]: undefined } })
}

async function refreshOpportunity(id: string): Promise<void> {
  try {
    upsert(await call(window.api.opportunities.get(id)))
  } catch {
    // Not critical: the status badge refreshes next time the list loads.
  }
}

/** Saves status / deadline / notes immediately and updates every view (REQ-TRK-02). */
export async function updateOpportunity(id: string, patch: OpportunityPatch): Promise<Opportunity> {
  const opp = await call(window.api.opportunities.update(id, patch))
  upsert(opp)
  return opp
}

export function checkLink(id: string): Promise<boolean> {
  return runTask(taskKeys.link(id), () => call(window.api.opportunities.checkLink(id)), upsert)
}

export function findRequirements(id: string): Promise<boolean> {
  return runTask(taskKeys.requirements(id), () => call(window.api.opportunities.findRequirements(id)), upsert)
}

/** REQ-RES-11: 3–5 tailoring tips for this posting, saved on the opportunity. */
export function tailoringTips(id: string): Promise<boolean> {
  return runTask(taskKeys.tailor(id), () => call(window.api.opportunities.tailoringTips(id)), upsert)
}

export function runFitCheck(id: string): Promise<boolean> {
  return runTask(taskKeys.fit(id), () => call(window.api.opportunities.runFitCheck(id)), upsert)
}
