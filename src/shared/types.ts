// Shared IPC contracts between Main, Preload and Renderer.
// Keep this file free of Node/Electron imports so the renderer can use it.

import type { AITask, TaskModels } from './models'
import type { LetterDetails } from './letters'
import type { BannedPhrase } from './letterQuality'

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
  /** Model used for each task (recommended defaults plus the user's changes); null for custom endpoints. */
  taskModels: TaskModels | null
  /** Only the tasks the user changed from the recommended model. */
  taskOverrides: Partial<TaskModels>
}

/** Result of pinging one task's model with the saved key. */
export interface TaskModelTestResult {
  task: AITask
  model: string
  ok: boolean
  latencyMs: number | null
  message: string | null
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
  code: AIErrorCode | DocumentErrorCode | 'validation' | 'not_found' | 'resume_missing' | 'profile_incomplete' | 'internal'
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

/** Common civil engineering software: profile suggestions and the cover letter claim check. */
export const KNOWN_SOFTWARE = [
  'AutoCAD',
  'Civil 3D',
  'Revit',
  'MicroStation',
  'OpenRoads',
  'ArcGIS',
  'HEC-RAS',
  'HEC-HMS',
  'EPA SWMM',
  'SAP2000',
  'ETABS',
  'RISA-3D',
  'STAAD.Pro',
  'Synchro',
  'Bluebeam Revu',
  'Procore',
  'Primavera P6',
  'MS Project',
  'Excel',
  'MATLAB',
  'Python'
] as const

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
  /** Cover letter details: standing, major, availability, logistics (REQ-CLG-01). */
  letterDetails: LetterDetails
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

export const STATUS_LABELS: Record<OpportunityStatus, string> = {
  bookmarked: 'Bookmarked',
  researching: 'Researching',
  drafting: 'Drafting',
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  archived: 'Archived / Declined'
}

/** Statuses where a deadline no longer needs a warning (REQ-TRK-03). */
export const SUBMITTED_STATUSES: readonly OpportunityStatus[] = ['applied', 'interviewing', 'offer', 'archived']

export interface OpportunityPatch {
  status?: OpportunityStatus
  /** YYYY-MM-DD, or null to clear. */
  deadline?: string | null
  notes?: string
}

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

/** live: loads and looks right. unconfirmed: couldn't be confirmed. closed: posting closed. broken: missing page. */
export type LinkStatus = 'live' | 'unconfirmed' | 'closed' | 'broken'

/** employer: the firm's own website; ats: its hiring system (Workday, Greenhouse…); job_board: an aggregator. */
export type LinkSite = 'employer' | 'ats' | 'job_board' | 'other'

export interface LinkCheck {
  status: LinkStatus
  /** What kind of site the link is on. Missing on checks saved before this existed. */
  site?: LinkSite
  /** Where the link ended up after redirects. */
  finalUrl: string | null
  httpStatus: number | null
  /** Human-readable explanation. */
  reason: string
  checkedAt: string
}

export type RequirementLevel = 'required' | 'preferred'

export interface ListingRequirement {
  text: string
  level: RequirementLevel
}

export interface OpportunityRequirements {
  items: ListingRequirement[]
  /** search: from the discovery search; posting: read from the posting page; description: from the saved description. */
  source: 'search' | 'posting' | 'description'
  /** Explains an empty list (no posting, couldn't open it, none listed). */
  note: string | null
  extractedAt: string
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
  /** Requirements the listing states; null until extracted. */
  requirements: OpportunityRequirements | null
  /** Last live check of sourceUrl; null if never checked. */
  linkCheck: LinkCheck | null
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
  /** Requirements the posting lists, from the search. Missing on runs saved before this existed. */
  requirements?: ListingRequirement[]
  /** Live check of sourceUrl. Missing on runs saved before this existed. */
  linkCheck?: LinkCheck | null
  /** Set when this result is already saved as an opportunity. */
  savedOpportunityId: string | null
  /** True when a refreshed search found this result and the previous run of it didn't. */
  isNew?: boolean
}

/** The stages of a discovery search, in order, for the live progress list. */
export const DISCOVERY_STEPS = ['searching', 'reading', 'checking', 'employer'] as const
export type DiscoveryStep = (typeof DISCOVERY_STEPS)[number]

/** Pushed from Main while a discovery search runs; null when it ends. */
export interface DiscoveryProgress {
  step: DiscoveryStep
  /** One line about what this step found or is doing, e.g. "Found 9 postings and 6 firms". */
  detail: string | null
}

export interface DiscoveryRun {
  /** One saved search per sub-discipline and city: re-running it replaces the previous results. */
  id: string
  input: DiscoveryInput
  items: DiscoveredItem[]
  sources: SourceLink[]
  /** Results the AI returned that were dropped or downgraded because their links couldn't be verified. */
  unverifiedCount: number
  /** Links removed because they led to a missing page or a closed posting. */
  brokenLinkCount?: number
  /** Job-board links replaced with the firm's own listing. */
  directLinkCount?: number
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

// --- Cover Letter Workshop (Milestone 4) -------------------------------------------

export const SUGGESTION_CATEGORIES = ['Firm-Specific', 'Technical Fit', 'Clarity', 'Tone'] as const
export type SuggestionCategory = (typeof SUGGESTION_CATEGORIES)[number]
export type SuggestionStatus = 'pending' | 'applied' | 'dismissed'

export interface LetterSuggestion {
  id: string
  category: SuggestionCategory
  /** Exact text from the letter that the suggestion replaces. */
  original: string
  replacement: string
  rationale: string
  status: SuggestionStatus
}

export interface CoverLetter {
  id: string
  opportunityId: string
  title: string
  content: string
  suggestions: LetterSuggestion[]
  updatedAt: string
}

export interface CoverLetterSummary {
  opportunityId: string
  title: string
  wordCount: number
  updatedAt: string
}

export interface DraftResult {
  letter: CoverLetter
  /** Credentials or software named in the draft that the Master Resume doesn't mention. */
  unsupportedTerms: string[]
  /** Recommended Profile fields that were empty, and the part of the letter they'd improve. */
  suggestedDetails: { field: string; effect?: string }[]
}

export interface ReviewResult {
  letter: CoverLetter
  /** Suggestions dropped because they didn't match the letter or added unsupported claims. */
  droppedCount: number
}

export interface SaveLetterInput {
  opportunityId: string
  content: string
  /** Status changes for existing suggestions (Accept / Dismiss). */
  suggestionStatuses?: { id: string; status: SuggestionStatus }[]
}

export type ExportFormat = 'docx' | 'pdf'
export type ExportResult = { status: 'canceled' } | { status: 'saved'; filePath: string }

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
    /** Changes the given tasks' models (others keep theirs); null resets every task to the recommended model. */
    setTaskModels(provider: AIProviderId, overrides: Partial<TaskModels> | null): Promise<Result<AIConfigSnapshot>>
    testTaskModels(provider: AIProviderId): Promise<Result<TaskModelTestResult[]>>
  }
  profile: {
    get(): Promise<Result<UserProfile>>
    /** Letter details may be partial: only the given fields change. */
    update(
      patch: Partial<Omit<UserProfile, 'updatedAt' | 'letterDetails'>> & { letterDetails?: Partial<LetterDetails> }
    ): Promise<Result<UserProfile>>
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
    /** Saved searches, most recently run first (one per sub-discipline and city, up to 12). */
    history(): Promise<Result<DiscoveryRun[]>>
    /** Removes a saved search; saved opportunities are not affected. Returns the new list. */
    removeRun(id: string): Promise<Result<DiscoveryRun[]>>
    /** Saves a discovered result as an opportunity. */
    save(key: string): Promise<Result<Opportunity>>
    /** The running search's current step, or null when none is running. */
    getProgress(): Promise<Result<DiscoveryProgress | null>>
    /** Listens for live progress of a running search; returns a function that stops listening. */
    onProgress(listener: (progress: DiscoveryProgress | null) => void): () => void
  }
  opportunities: {
    list(): Promise<Result<Opportunity[]>>
    get(id: string): Promise<Result<Opportunity>>
    createManual(input: ManualImportInput): Promise<Result<Opportunity>>
    remove(id: string): Promise<Result<null>>
    generateDossier(id: string): Promise<Result<Opportunity>>
    runFitCheck(id: string): Promise<Result<Opportunity>>
    /** Extracts the listing's requirements from the posting or its description. */
    findRequirements(id: string): Promise<Result<Opportunity>>
    /** Re-checks that the opportunity's link still leads to a live page. */
    checkLink(id: string): Promise<Result<Opportunity>>
    /** Status, deadline and notes (REQ-TRK-02). Saved immediately. */
    update(id: string, patch: OpportunityPatch): Promise<Result<Opportunity>>
  }
  coverLetters: {
    list(): Promise<Result<CoverLetterSummary[]>>
    get(opportunityId: string): Promise<Result<CoverLetter | null>>
    /** Autosave (REQ-CL-06). Creates the letter on first save. */
    save(input: SaveLetterInput): Promise<Result<CoverLetter>>
    /** Rough first draft from the Master Resume and Firm Dossier (REQ-CL-02). */
    generateDraft(opportunityId: string): Promise<Result<DraftResult>>
    /** Structured edit suggestions for the saved letter text (REQ-CL-03). */
    review(opportunityId: string): Promise<Result<ReviewResult>>
    /** Writes a business letter and opens the OS save dialog (REQ-CL-07). */
    export(opportunityId: string, format: ExportFormat): Promise<Result<ExportResult>>
    /** The student's banned-phrase list (defaults until they change it; REQ-CLG-18a). */
    getBannedPhrases(): Promise<Result<BannedPhrase[]>>
    /** Saves the banned-phrase list; null resets it to the defaults. */
    saveBannedPhrases(list: BannedPhrase[] | null): Promise<Result<BannedPhrase[]>>
  }
  links: {
    openExternal(url: string): Promise<Result<OpenExternalResult>>
  }
  app: {
    info(): Promise<Result<{ version: string; dbPath: string; platform: string }>>
  }
}
