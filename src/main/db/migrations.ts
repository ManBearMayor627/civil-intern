/**
 * Ordered schema migrations. Each entry runs once inside a transaction and bumps
 * `PRAGMA user_version`. Never edit a shipped migration; append a new one.
 */
export const MIGRATIONS: string[] = [
  // 1 — SPEC.md §4 core schema + app-level settings / provider config.
  `
  CREATE TABLE user_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    full_name TEXT,
    email TEXT,
    phone TEXT,
    university TEXT,
    graduation_year TEXT,
    target_cities_json TEXT DEFAULT '[]',
    sub_disciplines_json TEXT DEFAULT '[]',
    skills_json TEXT DEFAULT '[]',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE documents (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('master_resume', 'base_cover_letter')),
    title TEXT NOT NULL,
    original_filename TEXT,
    extracted_text TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE opportunities (
    id TEXT PRIMARY KEY,
    company_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    city TEXT,
    sub_discipline TEXT,
    listing_type TEXT CHECK (listing_type IN ('active_posting', 'target_firm', 'manual')),
    source_url TEXT,
    raw_description TEXT,
    deadline TEXT,
    status TEXT NOT NULL DEFAULT 'bookmarked',
    dossier_json TEXT,
    fit_check_json TEXT,
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE cover_letters (
    id TEXT PRIMARY KEY,
    opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    suggestions_json TEXT DEFAULT '[]',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX idx_cover_letters_opportunity ON cover_letters(opportunity_id);
  CREATE INDEX idx_opportunities_status ON opportunities(status);

  -- Not in SPEC §4: key/value app settings (theme, text scale, active provider).
  CREATE TABLE app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  -- Not in SPEC §4: per-provider BYOK config. api_key_enc is a safeStorage ciphertext.
  CREATE TABLE ai_providers (
    provider TEXT PRIMARY KEY CHECK (provider IN ('anthropic', 'google', 'openai', 'custom')),
    api_key_enc BLOB,
    key_hint TEXT,
    model TEXT NOT NULL,
    base_url TEXT,
    verified_at TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  INSERT INTO user_profile (id) VALUES (1);
  `,
  // 2: listing requirements extracted from postings (not in SPEC §4; JSON like dossier_json).
  `
  ALTER TABLE opportunities ADD COLUMN requirements_json TEXT;
  `,
  // 3: result of the last live check of source_url.
  `
  ALTER TABLE opportunities ADD COLUMN link_check_json TEXT;
  `,
  // 4: per-task model choices for a provider family (JSON of the tasks the user changed).
  `
  ALTER TABLE ai_providers ADD COLUMN task_models_json TEXT;
  `
]
