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
  /** Sets the stars as the student's own (1–5); null goes back to the fit check's stars. */
  stars?: number | null
  resumeSent?: ResumeSent | null
  /** Ticks one tailoring tip on or off. */
  tailoringItem?: { id: string; done: boolean }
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
  /** 1–5, set from the fit check until the student sets it (REQ-RES-01–03); null if unrated. */
  stars: number | null
  starsByStudent: boolean
  /** Tailoring tips for this posting (REQ-RES-11–13); null until requested. */
  tailoring: TailoringTips | null
  /** Which resume file the student sent (REQ-RES-14); null until recorded. */
  resumeSent: ResumeSent | null
  notes: string
  createdAt: string
  updatedAt: string
}

// --- Resume improvement and tailoring (docs/phase-2-requirements.md Phase 2) --------

export const RESUME_CHANGE_KINDS = ['Order', 'Emphasis', 'Wording', 'Cut'] as const
export type ResumeChangeKind = (typeof RESUME_CHANGE_KINDS)[number]

/** One suggested change to the student's resume. Never adds anything the resume lacks. */
export interface ResumeChange {
  id: string
  kind: ResumeChangeKind
  /** Exact text from the Master Resume. */
  original: string
  /** The new text, or for Order and Cut, what to do. */
  change: string
  reason: string
  /** e.g. "3 of these 4 postings mention field engineering". */
  pattern: string | null
}

/** suggested: waiting for Add / Dismiss. todo: on the to-do list. done: ticked off. */
export type ResumeChangeStatus = 'suggested' | 'todo' | 'done' | 'dismissed'

export interface ResumePlanItem extends ResumeChange {
  status: ResumeChangeStatus
  addedAt: string
}

/** The to-do list for one sub-discipline version of the resume, or "All" (REQ-RES-08). */
export interface ResumePlan {
  /** A sub-discipline, or "All" for the Master Resume itself. */
  target: string
  items: ResumePlanItem[]
  /** The postings the last run learned from. */
  postings: { id: string; label: string }[]
  updatedAt: string
}

export interface ImproveResumeInput {
  target: string
  opportunityIds: string[]
}

export interface ImproveResumeResult {
  plan: ResumePlan
  /** Suggestions dropped because they added something the resume doesn't contain. */
  droppedCount: number
}

export interface TailoringItem extends ResumeChange {
  done: boolean
}

export interface TailoringTips {
  items: TailoringItem[]
  droppedCount: number
  provider: AIProviderId
  model: string
  generatedAt: string
}

export interface ResumeSent {
  /** e.g. "Resume_Structural.docx". */
  label: string
  /** YYYY-MM-DD. */
  date: string | null
  note: string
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

/** The Guide's four scorecard criteria (REQ-CLG-20). Review suggestions are grouped by them (REQ-CLG-22). */
export const RUBRIC_CRITERIA = ['specificity', 'proof', 'voice', 'structure'] as const
export type RubricCriterion = (typeof RUBRIC_CRITERIA)[number]
export const RUBRIC_INFO: Record<RubricCriterion, { label: string; short: string; scale: string }> = {
  specificity: {
    label: 'Company and Role Specificity',
    short: 'Specificity',
    scale: '4: names a specific project, practice area or office of this firm and ties it to the role. 1: could be sent to any firm.'
  },
  proof: {
    label: 'Technical and Practical Proof',
    short: 'Proof',
    scale: '4: one concrete project, lab or job with the tools used and what came of it. 1: only claims of skills.'
  },
  voice: {
    label: 'Voice and Authenticity',
    short: 'Voice',
    scale:
      '4: sounds like a capable, curious student; plain, natural and genuine, with no awkward phrasing. Score 3 or lower for any clumsy or unnatural sentence, such as a parenthetical aside or a qualification that reads oddly aloud. 1: clichés, flattery or inflated claims.'
  },
  structure: {
    label: 'Structure and Conciseness',
    short: 'Structure',
    scale:
      '4: clear paragraphs in a logical order, skimmable in 20 seconds, and every sentence adds a specific fact or insight. Score 3 or lower if any sentence is generic filler anyone could write, or if a list of items slows the reader. A brief closing thank-you is expected and is not filler. 1: rambling or disorganized.'
  }
}
/** A total below this, or any criterion below 3, means the letter needs work (REQ-CLG-19b, 21). */
export const SCORE_TARGET = { total: 13, min: 3 }

export const SUGGESTION_CATEGORIES = RUBRIC_CRITERIA
export type SuggestionCategory = RubricCriterion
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

export type ClaimSource = 'resume' | 'student' | 'posting' | 'dossier' | 'none'

export interface CriterionScore {
  criterion: RubricCriterion
  /** 1–4. */
  score: number
  reason: string
  /** For scores below 4: the exact sentence responsible, and one concrete fix. */
  quote?: string
  fix?: string
}

/** The review loop's verdict on a letter (REQ-CLG-19–21). */
export interface LetterScorecard {
  criteria: CriterionScore[]
  /** Sum of the four scores, out of 16. */
  total: number
  /** Factual claims with no supporting source (REQ-CLG-19). */
  unsourcedClaims: string[]
  /** How many claims the trace checked. */
  claimCount: number
  /** Ids of the quality gates that failed on the scored text. */
  failedGates: string[]
  /** Revisions in the released text (0–2). Can be fewer than roundsRun if an earlier version scored best. */
  revisions: number
  /** Revision rounds the loop attempted. Missing on scorecards saved before this existed. */
  roundsRun?: number
  /** Set when no version passed the must-pass checks (REQ-CLG-19c). */
  warning: string | null
  /** True when the student rescored after editing. */
  rescored: boolean
  /** The exact text that was scored, so the Workshop knows when it was edited since. */
  scoredContent: string
  scoredAt: string
}

export interface CoverLetter {
  id: string
  opportunityId: string
  title: string
  content: string
  suggestions: LetterSuggestion[]
  scorecard: LetterScorecard | null
  updatedAt: string
}

/** The stages of the pre-release review loop, for the Workshop's live progress list (REQ-CLG-19d). */
export const LETTER_STEPS = ['drafting', 'checking', 'revising', 'done'] as const
export type LetterStep = (typeof LETTER_STEPS)[number]

/** Pushed from Main while a draft or rescore runs; step null when it ends. */
export interface LetterProgress {
  opportunityId: string
  step: LetterStep | null
  /** One line, e.g. "Round 1 of 2: fixing 3 problems". */
  detail: string | null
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
  /** Set when the draft was written but the review loop couldn't finish (e.g. network loss). */
  reviewError: string | null
  /** True when the review finished at least one check before the error (so a scorecard exists). */
  reviewStoppedEarly: boolean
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
    tailoringTips(id: string): Promise<Result<Opportunity>>
    runFitCheck(id: string): Promise<Result<Opportunity>>
    /** Extracts the listing's requirements from the posting or its description. */
    findRequirements(id: string): Promise<Result<Opportunity>>
    /** Re-checks that the opportunity's link still leads to a live page. */
    checkLink(id: string): Promise<Result<Opportunity>>
    /** Status, deadline and notes (REQ-TRK-02). Saved immediately. */
    update(id: string, patch: OpportunityPatch): Promise<Result<Opportunity>>
  }
  resume: {
    /** Every to-do list, by target (sub-discipline or "All"). */
    getPlans(): Promise<Result<ResumePlan[]>>
    /** Suggestions for one target from up to 4 postings (REQ-RES-05–07). */
    improve(input: ImproveResumeInput): Promise<Result<ImproveResumeResult>>
    /** Add to the to-do list, tick off, reopen or dismiss one item. */
    setItemStatus(target: string, itemId: string, status: ResumeChangeStatus): Promise<Result<ResumePlan>>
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
    /** Re-runs the gates, claim trace and critic on the saved text; never changes it (REQ-CLG-20a). */
    rescore(opportunityId: string): Promise<Result<CoverLetter>>
    /** Listens for the review loop's live stages; returns a function that stops listening. */
    onProgress(listener: (progress: LetterProgress) => void): () => void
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
  clipboard: {
    /** Copies plain text via Electron's clipboard in Main (the renderer has no clipboard permission). */
    writeText(text: string): Promise<Result<null>>
  }
  app: {
    info(): Promise<Result<{ version: string; dbPath: string; platform: string }>>
  }
}
