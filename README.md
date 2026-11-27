<p align="center">
  <img src="build/icon.png" alt="CivilIntern icon" width="96" height="96">
</p>

<h1 align="center">CivilIntern</h1>

<p align="center">
  A desktop app that helps civil engineering students find <strong>Summer 2027</strong> internships,
  research firms, check their resume fit, write tailored cover letters, and track every application.
</p>

<p align="center">
  <a href="https://github.com/ManBearMayor627/civil-intern/releases/latest/download/CivilIntern-Setup.exe"><strong>⬇ Download for Windows</strong></a>
  <br>
  <sub>Windows 10 or 11 · <a href="https://github.com/ManBearMayor627/civil-intern/releases/latest">release notes</a></sub>
</p>

---

## What it does

- **Discover internships.** Searches the web for open Summer 2027 postings and notable civil engineering firms near your target cities, filtered by sub-discipline (Structural, Geotechnical, Transportation, Water Resources, Construction Management, Land Development, Surveying). Every link is checked before it's shown, and the firm's own listing is preferred over job boards.
- **Import from Handshake or anywhere else.** Paste a job description or link to add it yourself.
- **Firm dossiers.** Office locations, specialties, the software they use, and real projects, each with a source link. If no project can be verified, it says so instead of guessing.
- **Listing requirements.** The required and preferred qualifications for each posting, pulled from the posting itself.
- **Fit check.** Compares your resume with a posting: a Strong, Moderate or Stretch match, your matching strengths, missing keywords, and what to emphasize.
- **Cover letter workshop.** Generates a rough first draft from your resume, then suggests edits by category (Firm-Specific, Technical Fit, Clarity, Tone) that you accept or dismiss. Export to Word (`.docx`) or PDF.
- **Application tracker.** A Kanban board or sortable table with deadline warnings, filters, and notes.

CivilIntern never invents experience, coursework, GPAs, certifications, or software you don't list on your resume, and it flags anything in a draft that your resume doesn't support.

## Download and install (Windows)

1. [**Download CivilIntern-Setup.exe**](https://github.com/ManBearMayor627/civil-intern/releases/latest/download/CivilIntern-Setup.exe). This link always gets the newest version.
2. Open the file you downloaded.
3. If Windows shows **"Windows protected your PC"**, click **More info**, then **Run anyway**. (Code signing is being set up; see [Code signing](#code-signing).)
4. Follow the installer. You can choose the install folder.
5. Open **CivilIntern** from the desktop shortcut or the Start menu.

To uninstall, use **Settings → Apps → Installed apps → CivilIntern → Uninstall**. Your saved data is kept unless you delete it yourself (see *Your data* below).

### macOS

There's no prebuilt Mac download yet. You can build it yourself on a Mac; see [Build from source](#build-from-source). macOS will warn that the app is from an unidentified developer; right-click the app and choose **Open** the first time.

## First run: connect an AI provider

CivilIntern uses your own AI API key ("bring your own key"). On first launch, pick a provider, paste a key, and click **Test Connection**.

| Provider | Web search for discovery | Get a key |
|---|---|---|
| Anthropic (Claude) | Yes | [console.anthropic.com](https://console.anthropic.com/) |
| Google (Gemini) | Yes | [aistudio.google.com](https://aistudio.google.com/apikey) |
| OpenAI | Yes | [platform.openai.com](https://platform.openai.com/api-keys) |
| Custom (OpenAI-compatible endpoint) | No (use Manual Import) | Your own server |

**Costs:** API usage is billed by the provider to your account. A discovery search or firm dossier uses a few model calls plus web searches. Setting a monthly spending limit with your provider is a good idea.

Then go to **Profile** to upload your resume (PDF or Word) and set your target cities, sub-disciplines and skills.

## Your data

Everything stays on your computer. There's no CivilIntern server or account.

- Your profile, documents, opportunities and letters are stored in a local database:
  - Windows: `%APPDATA%\CivilIntern\civilintern.sqlite`
  - macOS: `~/Library/Application Support/CivilIntern/civilintern.sqlite`
- API keys are encrypted with your operating system's secure storage and never leave your machine except in requests to the provider you chose.
- Your resume and job details are sent only to your chosen AI provider when you run a search, dossier, fit check, or cover letter action.

## Build from source

Requirements: [Node.js](https://nodejs.org/) 22.12 or newer, and Git.

```bash
git clone https://github.com/ManBearMayor627/civil-intern.git
cd civil-intern
npm install
npm run dev          # run the app in development mode
```

| Command | What it does |
|---|---|
| `npm run dev` | Run with hot reload |
| `npm run typecheck` | Type-check the main and renderer code |
| `npm run lint` | Lint |
| `npm run build` | Typecheck and build to `out/` |
| `npm run dist:win` | Build the Windows installer into `dist/` (run on Windows) |
| `npm run dist:mac` | Build the macOS `.dmg` into `dist/` (run on a Mac) |

### Tech stack

Electron, React, TypeScript, Tailwind CSS, Radix UI, SQLite (`better-sqlite3`), the Vercel AI SDK (Anthropic, Google, OpenAI and OpenAI-compatible providers), Zod, `unpdf` and `mammoth` for document import, and `docx` for Word export.

All database access, file handling and AI calls run in Electron's main process; the window has no direct access to Node.js or your API keys. See [`SPEC.md`](SPEC.md) for the full requirements and database schema.

## Code signing

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

Windows installers are built by GitHub Actions directly from this repository and signed through SignPath Foundation. Signing is pending approval; until it's active, installers are unsigned and Windows shows a SmartScreen warning. See the [code signing policy](CODE_SIGNING_POLICY.md), which includes the privacy policy.

## License

[MIT](LICENSE)
