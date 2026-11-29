// Model catalog and per-task defaults for the built-in provider families.
// Shared by Main (routing each AI call) and Renderer (the "Models by task" settings card).
// Keep this file free of Node/Electron imports.

import type { AIProviderId } from './types'

/** The four kinds of AI work the app does. Each one can use a different model. */
export const AI_TASKS = ['extraction', 'research', 'analysis', 'writing'] as const
export type AITask = (typeof AI_TASKS)[number]
export type TaskModels = Record<AITask, string>

/** Families with a model catalog. The custom endpoint uses its single model for every task. */
export type ModelFamily = Exclude<AIProviderId, 'custom'>
export const MODEL_FAMILIES: readonly ModelFamily[] = ['anthropic', 'google', 'openai']

export function isModelFamily(provider: AIProviderId): provider is ModelFamily {
  return provider !== 'custom'
}

export const TASK_INFO: Record<AITask, { label: string; usedFor: string; needs: string }> = {
  extraction: {
    label: 'Extraction',
    usedFor: 'Turning search notes into results, employer links and posting requirements',
    needs: 'Accurate copying into a fixed format. Every link is checked by the app afterwards.'
  },
  research: {
    label: 'Web research',
    usedFor: 'Discover searches, employer-page searches, requirement lookups, dossier research',
    needs: 'Good judgment about which search results matter.'
  },
  analysis: {
    label: 'Analysis',
    usedFor: 'Fit Checks, Firm Dossier write-ups and cover letter reviews',
    needs: 'Weighing your resume against a posting honestly.'
  },
  writing: {
    label: 'Writing',
    usedFor: 'Cover letter drafts',
    needs: 'The best writing, because this is what you send.'
  }
}

export type ModelTier = 'budget' | 'standard' | 'premium'

export interface CatalogModel {
  id: string
  name: string
  tier: ModelTier
  /** List price in USD per 1M tokens, standard tier, as of the date below. */
  inputPrice: number
  outputPrice: number
  note?: string
}

/** When the prices below were checked. Shown in the UI so students know they can drift. */
export const PRICES_AS_OF = 'November 2026'

export const MODEL_CATALOG: Record<ModelFamily, CatalogModel[]> = {
  anthropic: [
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', tier: 'budget', inputPrice: 0.1, outputPrice: 0.5 },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', tier: 'standard', inputPrice: 2, outputPrice: 10 },
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', tier: 'premium', inputPrice: 4, outputPrice: 20 },
    { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', tier: 'premium', inputPrice: 8, outputPrice: 40, note: 'Most capable, highest cost' }
  ],
  google: [
    {
      id: 'gemini-3.8-flash',
      name: 'Gemini 3.8 Flash',
      tier: 'budget',
      inputPrice: 0.75,
      outputPrice: 3.75,
      note: 'Introductory price; rises to $1.50 / $7.50 on Jan 1, 2027'
    },
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tier: 'standard', inputPrice: 1.5, outputPrice: 7.5 },
    { id: 'gemini-4-neon', name: 'Gemini 4 Neon', tier: 'premium', inputPrice: 3, outputPrice: 15 },
    { id: 'gemini-4-argon', name: 'Gemini 4 Argon', tier: 'premium', inputPrice: 4, outputPrice: 20, note: 'Deep reasoning' }
  ],
  openai: [
    { id: 'gpt-6-luna', name: 'GPT-6 Luna', tier: 'budget', inputPrice: 0.1, outputPrice: 0.5 },
    { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', tier: 'standard', inputPrice: 1, outputPrice: 5 },
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', tier: 'standard', inputPrice: 2, outputPrice: 10 },
    { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', tier: 'premium', inputPrice: 8, outputPrice: 40 }
  ]
}

/**
 * Recommended "student budget" defaults: cheap models where the app verifies the output
 * anyway, the best model only for the cover letter the student actually sends.
 * Gemini extraction uses Hydrogen: it matches 3.8 Flash's price from Jan 2027 and is stronger.
 */
export const DEFAULT_TASK_MODELS: Record<ModelFamily, TaskModels> = {
  anthropic: { extraction: 'claude-haiku-5-5', research: 'claude-sonnet-5-5', analysis: 'claude-sonnet-5-5', writing: 'claude-opus-5-5' },
  google: { extraction: 'gemini-4-hydrogen', research: 'gemini-4-hydrogen', analysis: 'gemini-4-hydrogen', writing: 'gemini-4-neon' },
  openai: { extraction: 'gpt-6-luna', research: 'gpt-6.1-terra', analysis: 'gpt-6.2-sol', writing: 'gpt-6.2-astra' }
}

/** Fills in any task the user hasn't changed with the family's recommended model. */
export function effectiveTaskModels(family: ModelFamily, overrides: Partial<TaskModels> | null | undefined): TaskModels {
  const base = DEFAULT_TASK_MODELS[family]
  const out = { ...base }
  for (const task of AI_TASKS) {
    const v = overrides?.[task]?.trim()
    if (v) out[task] = v
  }
  return out
}

export function findCatalogModel(family: ModelFamily, id: string): CatalogModel | undefined {
  return MODEL_CATALOG[family].find((m) => m.id === id)
}

// --- Cost estimate ------------------------------------------------------------------

/** Web search fee per search, USD. Gemini includes 5,000 free searches a month, so 0 here. */
export const SEARCH_FEE: Record<ModelFamily, number> = { anthropic: 0.01, google: 0, openai: 0.01 }

/**
 * Rough token sizes of each user action, per AI call: [task, input tokens, output tokens
 * (including thinking), web searches]. Estimates from the prompts, not measurements.
 */
export const ACTION_PROFILES: Record<string, [AITask, number, number, number][]> = {
  'Discover search': [
    ['research', 45_000, 6_000, 8],
    ['extraction', 12_000, 5_000, 0],
    ['research', 35_000, 3_000, 8],
    ['extraction', 7_000, 1_000, 0]
  ],
  'Firm dossier': [
    ['research', 35_000, 5_000, 6],
    ['analysis', 10_000, 4_000, 0]
  ],
  'Find requirements': [
    ['extraction', 4_000, 1_500, 0],
    ['research', 15_000, 2_000, 3],
    ['extraction', 5_000, 1_500, 0]
  ],
  'Fit check': [['analysis', 6_000, 3_000, 0]],
  // Draft, then the review loop (REQ-CLG-19e): a typical letter gets one revision, and each
  // check is a claim trace plus a critic score.
  'Cover letter draft': [
    ['writing', 7_000, 4_000, 0],
    ['analysis', 9_000, 2_000, 0],
    ['analysis', 9_000, 1_500, 0],
    ['writing', 9_000, 4_000, 0],
    ['analysis', 9_000, 2_000, 0],
    ['analysis', 9_000, 1_500, 0]
  ],
  'Cover letter review': [['analysis', 7_000, 3_000, 0]],
  'Cover letter rescore': [
    ['analysis', 9_000, 2_000, 0],
    ['analysis', 9_000, 1_500, 0]
  ],
  'Improve my resume': [['analysis', 12_000, 3_000, 0]],
  'Tailoring tips': [['analysis', 8_000, 1_500, 0]]
}

/** How often an active student does each action in a month, for the monthly estimate. */
export const TYPICAL_MONTH: Record<string, number> = {
  'Discover search': 4,
  'Firm dossier': 8,
  'Find requirements': 10,
  'Fit check': 10,
  'Cover letter draft': 6,
  'Cover letter review': 6,
  // Only after hand edits, so less often than drafts.
  'Cover letter rescore': 3,
  'Improve my resume': 3,
  'Tailoring tips': 8
}

/** Estimated USD cost of one action, or null when a chosen model isn't in the catalog. */
export function estimateActionCost(family: ModelFamily, models: TaskModels, action: string): number | null {
  let total = 0
  for (const [task, input, output, searches] of ACTION_PROFILES[action] ?? []) {
    const m = findCatalogModel(family, models[task])
    if (!m) return null
    total += (input / 1e6) * m.inputPrice + (output / 1e6) * m.outputPrice + searches * SEARCH_FEE[family]
  }
  return total
}

export function estimateMonthlyCost(family: ModelFamily, models: TaskModels): number | null {
  let total = 0
  for (const [action, count] of Object.entries(TYPICAL_MONTH)) {
    const c = estimateActionCost(family, models, action)
    if (c === null) return null
    total += c * count
  }
  return total
}
