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
  | 'unknown'

export type DocumentErrorCode =
  | 'file_unsupported'
  | 'file_too_large'
  | 'file_corrupted'
  | 'file_encrypted'
  | 'file_no_text'
  | 'file_unreadable'

export interface AppError {
  code: AIErrorCode | DocumentErrorCode | 'validation' | 'internal'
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
  links: {
    openExternal(url: string): Promise<Result<OpenExternalResult>>
  }
  app: {
    info(): Promise<Result<{ version: string; dbPath: string; platform: string }>>
  }
}
