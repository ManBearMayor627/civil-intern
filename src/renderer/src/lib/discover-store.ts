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
  ManualImportInput,
  Opportunity,
  OpportunityPatch,
  ReviewResult
} from '@shared/types'
import { ApiError, call, errorMessage } from '@/lib/api'

export type TaskState =
  | { status: 'running'; startedAt: number }
  | { status: 'error'; message: string; code: string | null }

interface State {
  opportunities: Opportunity[] | null
  lastRun: DiscoveryRun | null
  loadError: string | null
  tasks: Record<string, TaskState | undefined>
  /** Cover letters by opportunity id; undefined = not loaded yet, null = none saved. */
  letters: Record<string, CoverLetter | null | undefined>
  /** Bumped whenever a letter's text is replaced from outside the editor (load, AI draft). */
  letterRev: Record<string, number>
  lastDraft: Record<string, DraftResult | undefined>
  lastReview: Record<string, ReviewResult | undefined>
  /** Live step of a running discovery search, and when that step began. */
  discoveryProgress: (DiscoveryProgress & { stepStartedAt: number }) | null
}

let state: State = {
  opportunities: null,
  lastRun: null,
  loadError: null,
  tasks: {},
  letters: {},
  letterRev: {},
  lastDraft: {},
  lastReview: {},
  discoveryProgress: null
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
  review: (id: string) => `review:${id}`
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
  loading ??= Promise.all([call(window.api.opportunities.list()), call(window.api.discovery.getLast())])
    .then(([opportunities, lastRun]) => set({ opportunities, lastRun, loadError: null }))
    .catch((err) => set({ loadError: errorMessage(err) }))
    .finally(() => {
      loading = null
    })
  return loading
}

// Main pushes each step of a running search; keep it here so it survives switching views.
window.api.discovery.onProgress((p) => {
  const prev = state.discoveryProgress
  set({
    discoveryProgress: p ? { ...p, stepStartedAt: prev?.step === p.step ? prev.stepStartedAt : Date.now() } : null
  })
})

export function runDiscovery(input: DiscoveryInput): Promise<boolean> {
  return runTask(taskKeys.discovery, () => call(window.api.discovery.run(input)), (lastRun) => set({ lastRun }))
}

export async function saveDiscovered(key: string): Promise<Opportunity> {
  const opp = await call(window.api.discovery.save(key))
  upsert(opp)
  if (state.lastRun) {
    set({
      lastRun: {
        ...state.lastRun,
        items: state.lastRun.items.map((i) => (i.key === key ? { ...i, savedOpportunityId: opp.id } : i))
      }
    })
  }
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
    lastRun: state.lastRun && {
      ...state.lastRun,
      items: state.lastRun.items.map((i) => (i.savedOpportunityId === id ? { ...i, savedOpportunityId: null } : i))
    }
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

export function runFitCheck(id: string): Promise<boolean> {
  return runTask(taskKeys.fit(id), () => call(window.api.opportunities.runFitCheck(id)), upsert)
}
