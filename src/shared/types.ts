// Shared IPC contracts between Main, Preload and Renderer.
// Keep this file free of Node/Electron imports so the renderer can use it.

export type ThemePreference = 'light' | 'dark' | 'system'
export type TextScale = 100 | 115 | 125

export const AI_PROVIDERS = ['anthropic', 'google', 'openai', 'custom'] as const
export type AIProviderId = (typeof AI_PROVIDERS)[number]

export interface AppSettings {
  theme: ThemePreference
  textScale: TextScale
}

/** Public, key-free view of one provider's configuration. The raw key never leaves Main. */
export interface ProviderStatus {
  provider: AIProviderId
  hasKey: boolean
  /** Last four characters of the stored key, for recognition only. */
  keyHint: string | null
  model: string
  baseURL: string | null
  verifiedAt: string | null
}

export interface AIConfigSnapshot {
  activeProvider: AIProviderId | null
  providers: ProviderStatus[]
  /** True when the active provider has a stored key that has passed Test Connection. */
  isReady: boolean
  encryptionAvailable: boolean
  /** Whether the active provider can run live web search (false for custom endpoints, REQ-DISC-04). */
  webSearchAvailable: boolean
}

export interface ProviderInput {
  provider: AIProviderId
  /** Omit to keep (or test) the already stored key. */
  apiKey?: string
  model: string
  baseURL?: string | null
}

export type AIErrorCode =
  | 'invalid_key'
  | 'permission_denied'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'model_not_found'
  | 'bad_request'
  | 'network'
  | 'provider_unavailable'
  | 'missing_key'
  | 'invalid_base_url'
  | 'encryption_unavailable'
  | 'invalid_response'
  | 'web_search_unavailable'
  | 'busy'
  | 'unknown'

export type DocumentErrorCode =
  | 'file_unsupported'
  | 'file_too_large'
  | 'file_corrupted'
  | 'file_encrypted'
  | 'file_no_text'
  | 'file_unreadable'

export interface AppError {
  code: AIErrorCode | DocumentErrorCode | 'validation' | 'not_found' | 'resume_missing' | 'internal'
  message: string
  /** For document errors: the name of the file that failed, so the paste fallback can keep it. */
  filename?: string
}

// --- Profile & documents (Milestone 2) ---------------------------------------------

export const SUB_DISCIPLINES = [
  'Structural',
  'Geotechnical',
  'Transportation & Traffic',
  'Water Resources & Environmental',
  'Construction Management',
  'Land Development / Site Civil',
  'Surveying & Geomatics'
] as const
export type SubDiscipline = (typeof SUB_DISCIPLINES)[number]

export interface TargetCity {
  /** Free text, e.g. "Denver, CO". */
  name: string
  /** Optional search radius in miles; null means the city itself. */
  radiusMiles: number | null
}

export interface UserProfile {
  fullName: string
  email: string
  phone: string
  university: string
  graduationYear: string
  targetCities: TargetCity[]
  subDisciplines: SubDiscipline[]
  skills: string[]
  updatedAt: string | null
}

export type DocumentType = 'master_resume' | 'base_cover_letter'

export interface DocumentRecord {
  id: string
  type: DocumentType
  title: string
  originalFilename: string | null
  extractedText: string
  createdAt: string
  updatedAt: string
}

export type ImportDocumentResult =
  | { status: 'canceled' }
  | { status: 'imported'; document: DocumentRecord; pageCount: number | null }

export interface SaveDocumentTextInput {
  type: DocumentType
  text: string
  /** Set when the text came from a file the user tried to upload (paste fallback). */
  originalFilename?: string | null
}

// --- Discovery, dossiers & fit check (Milestone 3) ----------------------------------

export type ListingType = 'active_posting' | 'target_firm' | 'manual'

export const LISTING_LABELS: Record<ListingType, string> = {
  active_posting: 'Active Posting',
  target_firm: 'Target Firm',
  manual: 'Manual Import'
}

export const OPPORTUNITY_STATUSES = [
  'bookmarked',
  'researching',
  'drafting',
  'applied',
  'interviewing',
  'offer',
  'archived'
] as const
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number]

/** A web page returned by the provider's search tool. */
export interface SourceLink {
  url: string
  title: string | null
}

export interface DossierProject {
  name: string
  location: string | null
  summary: string
  /** Always one of the URLs the provider's web search actually returned. */
  sourceUrl: string
}

export interface FirmDossier {
  firmName: string
  overview: string
  website: string | null
  officeLocations: string[]
  specialties: string[]
  technicalSkills: string[]
  /** 0-4 verified projects. Empty means no project could be verified (REQ-DISC-07). */
  projects: DossierProject[]
  /** Why there are no verified projects, when `projects` is empty. */
  noProjectsReason: string | null
  sources: SourceLink[]
  /** False when built without web search (custom endpoint): based on the description only. */
  usedWebSearch: boolean
  provider: AIProviderId
  model: string
  generatedAt: string
}

export type MatchLevel = 'Strong' | 'Moderate' | 'Stretch'

export interface FitCheck {
  matchLevel: MatchLevel
  summary: string
  strengths: string[]
  missingKeywords: string[]
  suggestions: string[]
  /** Resume version the check was run against, to flag stale results. */
  resumeUpdatedAt: string
  usedDossier: boolean
  provider: AIProviderId
  model: string
  generatedAt: string
}

export interface Opportunity {
  id: string
  companyName: string
  roleTitle: string
  city: string | null
  subDiscipline: string | null
  listingType: ListingType
  sourceUrl: string | null
  rawDescription: string | null
  deadline: string | null
  status: OpportunityStatus
  dossier: FirmDossier | null
  fitCheck: FitCheck | null
  notes: string
  createdAt: string
  updatedAt: string
}

export interface DiscoveryInput {
  cities: TargetCity[]
  subDisciplines: SubDiscipline[]
}

export interface DiscoveredItem {
  /** Stable within one discovery run. */
  key: string
  companyName: string
  roleTitle: string
  city: string | null
  subDiscipline: string | null
  listingType: 'active_posting' | 'target_firm'
  /** Verified against the search sources; null if none could be verified. */
  sourceUrl: string | null
  description: string
  deadline: string | null
  /** Set when this result is already saved as an opportunity. */
  savedOpportunityId: string | null
}

export interface DiscoveryRun {
  input: DiscoveryInput
  items: DiscoveredItem[]
  sources: SourceLink[]
  /** Results the AI returned that were dropped or downgraded because their links couldn't be verified. */
  unverifiedCount: number
  provider: AIProviderId
  model: string
  searchedAt: string
}

export interface ManualImportInput {
  companyName: string
  roleTitle: string
  city?: string
  subDiscipline?: SubDiscipline | ''
  sourceUrl?: string
  description?: string
  deadline?: string
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError }

export interface TestConnectionResult {
  provider: AIProviderId
  model: string
  latencyMs: number
}

export interface OpenExternalResult {
  opened: boolean
  reason?: string
}

/** The API surface exposed on `window.api` by the preload script. */
export interface CivilInternApi {
  settings: {
    get(): Promise<Result<AppSettings>>
    update(patch: Partial<AppSettings>): Promise<Result<AppSettings>>
  }
  ai: {
    getConfig(): Promise<Result<AIConfigSnapshot>>
    testConnection(input: ProviderInput): Promise<Result<TestConnectionResult>>
    saveProvider(input: ProviderInput): Promise<Result<AIConfigSnapshot>>
    removeKey(provider: AIProviderId): Promise<Result<AIConfigSnapshot>>
    setActiveProvider(provider: AIProviderId): Promise<Result<AIConfigSnapshot>>
  }
  profile: {
    get(): Promise<Result<UserProfile>>
    update(patch: Partial<Omit<UserProfile, 'updatedAt'>>): Promise<Result<UserProfile>>
  }
  documents: {
    list(): Promise<Result<DocumentRecord[]>>
    /** Opens the OS file picker in Main, extracts text, and saves it. */
    importFile(type: DocumentType): Promise<Result<ImportDocumentResult>>
    /** Saves edited or pasted text for a document type (creates it if missing). */
    saveText(input: SaveDocumentTextInput): Promise<Result<DocumentRecord>>
    remove(type: DocumentType): Promise<Result<null>>
  }
  discovery: {
    /** Live web search for postings and firms (REQ-DISC-01). */
    run(input: DiscoveryInput): Promise<Result<DiscoveryRun>>
    /** The most recent run, so results survive switching tabs or restarting. */
    getLast(): Promise<Result<DiscoveryRun | null>>
    /** Saves a discovered result as an opportunity. */
    save(key: string): Promise<Result<Opportunity>>
  }
  opportunities: {
    list(): Promise<Result<Opportunity[]>>
    get(id: string): Promise<Result<Opportunity>>
    createManual(input: ManualImportInput): Promise<Result<Opportunity>>
    remove(id: string): Promise<Result<null>>
    generateDossier(id: string): Promise<Result<Opportunity>>
    runFitCheck(id: string): Promise<Result<Opportunity>>
  }
  links: {
    openExternal(url: string): Promise<Result<OpenExternalResult>>
  }
  app: {
    info(): Promise<Result<{ version: string; dbPath: string; platform: string }>>
  }
}
