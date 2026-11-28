# CivilIntern — Software Requirements Specification (EARS)

## 1. Purpose & Scope
**CivilIntern** is a local-first, cross-platform desktop application (macOS and Windows) that helps civil engineering undergraduates discover **Summer 2027** internships, research civil engineering firms and their projects, evaluate resume-to-job fit, draft and refine tailored cover letters, and track applications.

### EARS Notation Key
- **Ubiquitous:** `The [system] shall [response].`
- **Event-Driven:** `WHEN [trigger], the [system] shall [response].`
- **State-Driven:** `WHILE [precondition/state], the [system] shall [response].`
- **Optional Feature:** `WHERE [feature is enabled/present], the [system] shall [response].`
- **Unwanted Behavior:** `IF [error/unwanted condition], THEN the [system] shall [response].`

---

## 2. System Architecture & Non-Functional Requirements

### 2.1 Platform, Storage & Security
- **REQ-SYS-01:** The CivilIntern application shall run natively as a packaged desktop application on macOS (`.dmg`) and Windows (`.exe`) using Electron, React, and TypeScript.
- **REQ-SYS-02:** The CivilIntern application shall store all user profile data, documents, opportunities, and cover letters in a local SQLite database (`better-sqlite3`) on the user's machine.
- **REQ-SYS-03:** The CivilIntern application shall execute all database queries, file system operations, and AI SDK requests exclusively within the Electron Main process.
- **REQ-SYS-04:** The CivilIntern application shall enforce `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on all `BrowserWindow` instances.
- **REQ-SYS-05:** The CivilIntern application shall encrypt all stored AI provider API keys at rest using Electron's `safeStorage` API.
- **REQ-SYS-06:** WHEN the user clicks an external URL (firm website, job posting, or project citation), the CivilIntern application shall validate that the URL uses `https://` or `http://` before opening it in the user's default OS browser via `shell.openExternal()`.
- **REQ-SYS-07:** IF an external URL fails `http://` or `https://` validation, THEN the CivilIntern application shall block navigation and display an invalid-link warning.

### 2.2 Accessibility & UI
- **REQ-A11Y-01:** The CivilIntern application shall meet WCAG 2.1 AA contrast standards in both Light and Dark themes.
- **REQ-A11Y-02:** The CivilIntern application shall support full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Escape`) and visible focus indicators across all views and modals.
- **REQ-A11Y-03:** The CivilIntern application shall provide semantic HTML landmarks and ARIA labels on all interactive controls using Radix UI / `shadcn/ui` primitives.
- **REQ-A11Y-04:** WHEN the user selects a UI text scale (`100%`, `115%`, or `125%`) or theme (`Light`, `Dark`, or `System`) in Settings, the CivilIntern application shall apply the setting immediately and persist it across restarts.

---

## 3. Functional Requirements

### 3.1 Multi-Provider AI Setup & Onboarding (BYOK)
- **REQ-AI-01:** The AI service shall support Anthropic (Claude), Google (Gemini), OpenAI, and Custom OpenAI-Compatible endpoints through a unified provider-agnostic interface (`ai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/openai`).
- **REQ-AI-02:** WHILE no valid AI provider API key is configured, the CivilIntern application shall display the First-Run Onboarding wizard on launch.
- **REQ-AI-03:** WHEN the user selects an AI provider in Onboarding or Settings, the CivilIntern application shall display provider-specific instructions for pasting a shared key or generating a personal API key with a monthly spend cap.
- **REQ-AI-04:** WHEN the user clicks **Test Connection**, the CivilIntern application shall send a lightweight verification request to the selected provider and display a confirmation badge on success.
- **REQ-AI-05:** IF the API key is invalid, expired, rate-limited, or lacks quota, THEN the CivilIntern application shall display a clear, human-readable error message identifying the issue without crashing or exposing the raw key.
- **REQ-AI-06:** WHEN the user saves API keys for multiple providers, the CivilIntern application shall retain each provider's encrypted key independently so the user can switch active providers or model IDs without re-entering keys.
- **REQ-AI-07:** The AI service shall route every AI call by task — Extraction, Web research, Analysis, or Writing — and use the model configured for that task. For Anthropic, Google and OpenAI, each task shall default to a recommended low-cost model (premium only for cover letter writing), and Settings shall let the user change the model for any task, test the chosen models with the saved key, see an estimated cost, and reset to the recommended defaults. Custom endpoints shall use their single model for every task.
- **REQ-AI-08:** Settings shall offer a single place to choose the provider the app uses. Choosing a provider without a saved key shall preview its models and keep the current provider in use until a key is saved.
- **REQ-AI-09:** Long-running AI calls (web research and structured output) shall stream their responses so that networks, routers, or security software that close silent connections after about 60 seconds do not break a search. Failed AI calls shall be recorded in a local log (`logs/ai-errors.log` in the app data folder) containing only provider, model, error type, HTTP status, connection error code and timing — never keys, prompts, resumes or response bodies.

### 3.2 Profile & Document Ingestion
- **REQ-PROF-01:** WHEN the user uploads a Master Resume or Base Cover Letter in `.pdf` or `.docx` format, the CivilIntern application shall extract its plain text, persist the record to SQLite, and display an editable text preview.
- **REQ-PROF-02:** IF an uploaded `.pdf` or `.docx` file is corrupted, password-protected, or contains no extractable text (e.g., scanned image), THEN the CivilIntern application shall notify the user and offer a plain-text paste fallback.
- **REQ-PROF-03:** WHEN the user configures target cities/towns (with optional mile radius), civil engineering sub-disciplines (`Structural`, `Geotechnical`, `Transportation & Traffic`, `Water Resources & Environmental`, `Construction Management`, `Land Development / Site Civil`, `Surveying & Geomatics`), or technical software/skills, the CivilIntern application shall save those preferences to the local `user_profile` table.

### 3.3 Internship & Firm Discovery
- **REQ-DISC-01:** WHEN the user submits a discovery search with one or more target cities and civil sub-disciplines, the CivilIntern application shall query the active AI provider with live web search enabled to return active Summer 2027 internship postings and notable regional civil engineering firms.
- **REQ-DISC-02:** WHILE an AI web search or firm research request is in progress, the CivilIntern application shall display a loading skeleton and disable duplicate submissions.
- **REQ-DISC-03:** The CivilIntern application shall label each discovered result as either `Active Posting`, `Target Firm`, or `Manual Import`.
- **REQ-DISC-04:** WHERE the active AI provider is a Custom OpenAI-Compatible endpoint without native web search, the CivilIntern application shall display a notice indicating that automated web discovery is unavailable and direct the user to the Manual / Handshake Import flow.
- **REQ-DISC-05:** WHEN the user submits a job URL or pasted job description via **Manual / Handshake Import**, the CivilIntern application shall create an opportunity record and offer one-click Firm Dossier generation.
- **REQ-DISC-06:** WHEN the user opens a Firm Dossier, the CivilIntern application shall display the firm's overview, office locations, primary civil specialties, extracted technical skills/software, and 2–4 specific real projects with clickable source URLs.
- **REQ-DISC-07:** IF the AI web search cannot verify specific projects for a firm, THEN the CivilIntern application shall explicitly state that no verified projects were found rather than fabricating project details.
- **REQ-DISC-08:** IF an AI discovery response fails Zod schema validation, THEN the CivilIntern application shall retry once with a repair prompt and, if still invalid, display a recoverable error message.

### 3.4 Resume-to-Job Fit Check
- **REQ-FIT-01:** WHILE a Master Resume is saved in Profile, WHEN the user clicks **Run Fit Check** on any opportunity, the CivilIntern application shall compare the Master Resume against the opportunity's description and Firm Dossier.
- **REQ-FIT-02:** WHEN a Fit Check completes, the CivilIntern application shall display a qualitative match level (`Strong`, `Moderate`, or `Stretch`), a list of matched strengths, a list of missing keywords/software, and 2–3 concrete resume-emphasis suggestions.
- **REQ-FIT-03:** WHILE no Master Resume is uploaded, WHEN the user clicks **Run Fit Check**, the CivilIntern application shall prompt the user to upload a Master Resume in the Profile tab.

### 3.5 Cover Letter Workshop & Export
- **REQ-CL-01:** The Cover Letter Workshop shall present a two-pane layout with the cover letter editor in the left pane and AI review suggestions in the right pane.
- **REQ-CL-02:** WHEN the user clicks **Generate Rough First Draft**, the CivilIntern application shall generate a tailored starting cover letter grounded strictly in the user's Master Resume and the selected Firm Dossier, and display a banner reminding the user to review and personalize the draft.
- **REQ-CL-03:** WHEN the user clicks **Review & Tailor Draft**, the CivilIntern application shall analyze the current editor text against the Master Resume and Firm Dossier and return structured edit suggestions categorized as `Firm-Specific`, `Technical Fit`, `Clarity`, or `Tone`.
- **REQ-CL-04:** The AI service shall not invent work experience, coursework, GPAs, certifications, or software proficiencies absent from the user's Master Resume during draft generation or review.
- **REQ-CL-05:** WHEN the user clicks **Accept** on an edit suggestion card, the CivilIntern application shall replace the targeted snippet in the editor, mark the suggestion as applied, and preserve undo history.
- **REQ-CL-06:** WHEN the user edits or saves a cover letter, the CivilIntern application shall automatically persist the version linked to the selected opportunity in SQLite.
- **REQ-CL-07:** WHEN the user clicks **Export `.docx`** or **Export `.pdf`**, the CivilIntern application shall generate a cleanly formatted business-letter document and open the OS save dialog.

### 3.6 Application Tracker
- **REQ-TRK-01:** The Application Tracker shall allow the user to toggle between a Kanban Board view and a Sortable Table view.
- **REQ-TRK-02:** WHEN the user changes an opportunity's status (`Bookmarked`, `Researching`, `Drafting`, `Applied`, `Interviewing`, `Offer`, or `Archived / Declined`), the CivilIntern application shall persist the new status immediately.
- **REQ-TRK-03:** WHERE an opportunity has a recorded application deadline within 7 calendar days and its status is not `Applied`, `Interviewing`, `Offer`, or `Archived / Declined`, the CivilIntern application shall display a visual deadline warning badge.
- **REQ-TRK-04:** WHEN the user filters the Tracker by status, city, or civil sub-discipline, the CivilIntern application shall update the visible opportunities in real time.

---

## 4. Local Database Schema (SQLite)
```sql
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
  requirements_json TEXT,   -- required/preferred qualifications extracted from the listing
  link_check_json TEXT,     -- result of the last live check of source_url (status, site type, reason)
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

-- Key/value app state. Keys: theme ('light' | 'dark' | 'system'), textScale ('100' | '115' | '125'),
-- activeProvider ('anthropic' | 'google' | 'openai' | 'custom'), discovery_last (JSON of the most recent discovery run).
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Per-provider BYOK configuration (REQ-AI-06). Keys are never stored in plain text:
-- api_key_enc holds Electron safeStorage ciphertext, and key_hint holds only the last four characters.
CREATE TABLE ai_providers (
  provider TEXT PRIMARY KEY CHECK (provider IN ('anthropic', 'google', 'openai', 'custom')),
  api_key_enc BLOB,
  key_hint TEXT,
  model TEXT NOT NULL,
  base_url TEXT,            -- custom OpenAI-compatible endpoints only
  verified_at TEXT,         -- set when Test Connection succeeds for the saved key/model
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  task_models_json TEXT     -- REQ-AI-07: only the tasks the user changed, e.g. {"writing":"claude-fable-5-2"};
                            -- unchanged tasks use the recommended defaults in src/shared/models.ts (migration 4)
);

CREATE INDEX idx_cover_letters_opportunity ON cover_letters(opportunity_id);
CREATE INDEX idx_opportunities_status ON opportunities(status);
```

---

## 5. Phased Implementation Milestones
- **Milestone 1 (App Shell, DB & Multi-Provider BYOK):** Satisfies `REQ-SYS-01`–`07`, `REQ-A11Y-01`–`04`, `REQ-AI-01`–`06`.
- **Milestone 2 (Profile & Document Ingestion):** Satisfies `REQ-PROF-01`–`03`.
- **Milestone 3 (Discovery, Firm Dossiers & Fit Check):** Satisfies `REQ-DISC-01`–`08`, `REQ-FIT-01`–`03`.
- **Milestone 4 (Cover Letter Workshop & Export):** Satisfies `REQ-CL-01`–`07`.
- **Milestone 5 (Application Tracker, A11y Audit & Packaging):** Satisfies `REQ-TRK-01`–`04` and final `.dmg`/`.exe` packaging.
