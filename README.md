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
  <br>
  <sub>⚠ Windows may say <strong>"Windows protected your PC"</strong> because the app isn't code-signed yet. That's expected: click <strong>More info</strong>, then <strong>Run anyway</strong>. <a href="#download-and-install-windows">Details</a></sub>
</p>

---

## What it does

- **Find internships.** Searches the web for open Summer 2027 postings and notable civil engineering firms near your target cities, filtered by sub-discipline (Structural, Geotechnical, Transportation, Water Resources, Construction Management, Land Development, Surveying). Every link is checked before it's shown, and the firm's own listing is preferred over job boards.
- **Import from Handshake or anywhere else.** Paste a job description or link to add it yourself.
- **Firm dossiers.** Office locations, specialties, the software they use, and real projects, each with a source link. If no project can be verified, it says so instead of guessing.
- **Listing requirements.** The required and preferred qualifications for each posting, pulled from the posting itself.
- **Fit check.** Compares your resume with a posting: a Strong, Moderate or Stretch match, your matching strengths, missing keywords, and what to emphasize.
- **Cover letter workshop.** Drafts a four-section letter from your resume, checks it against your resume, and revises it up to twice before you see it. Live quality checks, a scorecard you can rescore, suggested edits you accept or dismiss, and a banned-phrase list you control. Export to Word (`.docx`) or PDF.
- **Improve my resume.** Pick a sub-discipline and get an honest to-do list based on your top-starred postings. You edit your own file; the app only suggests reordering, emphasis, wording or cuts.
- **Tailoring tips and stars.** A short checklist of resume changes for one posting, star ratings set by the fit check (change them anytime), and a record of which resume you sent.
- **My Applications.** A Kanban board or sortable table with deadline warnings, filters, and notes.
- **Sub-disciplines guide.** Not sure what Geotechnical or Site Civil actually involves? A page for each field explains the work, what interns do, the software you'll use, and who hires.
- **Live search progress.** See each step of a search as it happens: searching, reading results, checking links, finding employer pages.

CivilIntern never invents experience, coursework, GPAs, certifications, or software you don't list on your resume, and it flags anything in a draft that your resume doesn't support.

## Download and install (Windows)

1. [**Download CivilIntern-Setup.exe**](https://github.com/ManBearMayor627/civil-intern/releases/latest/download/CivilIntern-Setup.exe). This link always gets the newest version.
2. Open the file you downloaded.
3. Windows may show **"Windows protected your PC"**. This appears for any app that hasn't paid for a code-signing certificate yet; it doesn't mean anything is wrong. Click **More info**, then **Run anyway**. (Your browser may also ask whether to keep the download; choose **Keep**.)
4. Follow the installer. You can choose the install folder.
5. Open **CivilIntern** from the desktop shortcut or the Start menu.

To uninstall, use **Settings → Apps → Installed apps → CivilIntern → Uninstall**. Your saved data is kept unless you delete it yourself (see *Your data* below).

### macOS

There's no prebuilt Mac download yet. You can build it yourself on a Mac; see [Build from source](#build-from-source). macOS will warn that the app is from an unidentified developer; right-click the app and choose **Open** the first time.

## First run: connect an AI provider

CivilIntern uses your own AI API key ("bring your own key"). On first launch, a short guided setup helps you pick a provider (Google Gemini is the cheapest place to start), get a key, and click **Test Connection**. It takes about 5 minutes.

**You don't need a ChatGPT, Claude or Gemini subscription.** Those are chat plans; CivilIntern uses an *API key*, a separate pay-as-you-go account. You load a small amount of prepaid credit (or turn on billing) and each AI action costs a few cents. For most students, **$25 covers a whole internship search season**.

| Provider | Web search for discovery | Get a key |
|---|---|---|
| Google (Gemini) | Yes. 5,000 free searches a month | [aistudio.google.com](https://aistudio.google.com/apikey) |
| Anthropic (Claude) | Yes | [console.anthropic.com](https://console.anthropic.com/) |
| OpenAI | Yes | [platform.openai.com](https://platform.openai.com/api-keys) |
| Custom (OpenAI-compatible endpoint) | No (use Manual Import) | Your own server |

Tips:

- **Google (Gemini) is usually the cheapest.** Turn on billing for your key: Google's free tier can't search the web, and its terms let Google use free-tier prompts (which would include your resume) to improve its products.
- **Set a monthly spending limit** with whichever provider you use, so a mistake can never run up a bill.
- One key covers every model from that provider.

### Choosing models

Under **Settings → Your AI provider and models**, pick the provider CivilIntern uses. The app uses a recommended model for each kind of work:

| Task | Used for | Recommended |
|---|---|---|
| Extraction | Turning search notes into results, links and requirements | Low-cost model |
| Web research | Internship searches, employer pages, dossier research | Balanced model |
| Analysis | Fit Checks, dossier write-ups, cover letter reviews | Balanced model |
| Writing | Cover letter drafts | Best model |

You can upgrade any task to a stronger model, see an estimated cost per search and per month, check every chosen model with **Test these models**, and **Reset to recommended** at any time. Rough estimate for a busy month (4 searches, 8 dossiers, 10 fit checks, 6 cover letters) with the recommended models: about **$4 with Gemini, $5–6 with Claude or OpenAI**.

### Then set up your profile

The app opens on **Profile** until you've added your resume. Upload it (PDF or Word) and set your target cities, sub-disciplines and skills. Then use **Find Internships**, save what you like to **My Applications**, and write letters in **Cover Letters**.

## Troubleshooting

- **"Test Connection" works but searches fail.** A search runs for several minutes. If you see *"The connection … was closed partway through a long request,"* something on your network (router, firewall, VPN or security software) is cutting long connections. Try again or try another network.
- **"Out of credit" or "spending cap" messages.** Add credit or raise the monthly limit with your provider.
- **A model doesn't work.** Click **Test these models** in Settings. It names any task whose model your key can't use; pick another or reset to recommended.
- **Reporting a problem.** Failed AI calls are listed in `%APPDATA%\CivilIntern\logs\ai-errors.log` (macOS: `~/Library/Application Support/CivilIntern/logs/`). It holds only the provider, model, error type and timing: no keys, resume text or prompts. It's safe to share.

## Your data

Everything stays on your computer. There's no CivilIntern server or account.

- Your profile, documents, opportunities and letters are stored in a local database:
  - Windows: `%APPDATA%\CivilIntern\civilintern.sqlite`
  - macOS: `~/Library/Application Support/CivilIntern/civilintern.sqlite`
- API keys are encrypted with your operating system's secure storage and never leave your machine except in requests to the provider you chose.
- Your resume and job details are sent only to your chosen AI provider when you run a search, dossier, fit check, requirements lookup, cover letter action, Improve my resume, or tailoring tips.
- A small diagnostics log of failed AI calls is kept in the `logs` folder next to the database. It never contains keys, prompts or resume text.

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
