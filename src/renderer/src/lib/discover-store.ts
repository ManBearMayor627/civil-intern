/**
 * Renderer-side cache of opportunities, the last discovery run, and in-flight AI tasks.
 * Lives at module level so long AI requests keep their progress when the user switches views.
 */
import * as React from 'react'
import type { DiscoveryInput, DiscoveryRun, ManualImportInput, Opportunity } from '@shared/types'
import { ApiError, call, errorMessage } from '@/lib/api'

export type TaskState =
  | { status: 'running'; startedAt: number }
  | { status: 'error'; message: string; code: string | null }

interface State {
  opportunities: Opportunity[] | null
  lastRun: DiscoveryRun | null
  loadError: string | null
  tasks: Record<string, TaskState | undefined>
}

let state: State = { opportunities: null, lastRun: null, loadError: null, tasks: {} }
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
  fit: (id: string) => `fit:${id}`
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

export function runFitCheck(id: string): Promise<boolean> {
  return runTask(taskKeys.fit(id), () => call(window.api.opportunities.runFitCheck(id)), upsert)
}
