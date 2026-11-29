# CivilIntern: Phase 2 Requirements (Draft for Discussion)

**Status:** Draft, November 28, 2026. Next build: Phases 1–3, agreed November 28, 2026 (build detail in §6a). Extends `SPEC.md` and `docs/cover-letter-requirements.md` (the "letter doc"), using the same EARS notation.
**Replaces:** in the letter doc, build steps 4 and 5 (§8), the Experience Bank and Letter Brief designs (§3.2, §3.3) and REQ-CLG-02–05. Those requirements are carried forward here, expanded. REQ-CLG-24 (Copy text) moves to Phase 4.

---

## 1. Goal

Help students across the whole search, not only the cover letter:

1. Make the **resume** as strong as the letters, because every application needs one and many don't ask for a letter.
2. Capture the student's **stories** once and use them for letters now and interviews later.
3. Support what happens **after** applying: the people met, the thank-you notes and the interviews.

## 2. Principles (apply to every phase)

- **The Master Resume is the source of truth.** The app keeps one resume: the student's complete one. Every honesty check compares against it (plus their own Experience Bank entries, where stated below). Versions the student keeps in their own files may reorder, reword or cut it, never add to it. Profile settings never count as proof.
- **Nothing invented.** AI may reorder, cut, reword or ask questions. It never adds experience, skills, tools, numbers or credentials the student didn't provide.
- **Suggestions, not silent edits.** Every AI change is shown as a suggestion the student accepts or dismisses, as in Review & Tailor today.
- **The student's own words.** Where a feature asks the student to explain something ("why this matters to me", "what I did"), the AI may tighten the wording but never replaces the meaning.
- **Local and private.** Everything stays in the local database. Text is sent to the student's AI provider only for the action they start, and the app says so where personal notes are involved (Phase 5).
- **Cost shown up front.** Each new AI action appears in the Settings cost estimate.

## 3. Build order

| Phase | What | Size |
|---|---|---|
| 1 | **Skills from the resume** (replaces the hand-picked list) | Small |
| 2 | **Resume improvement by sub-discipline (to-do lists), star ratings, tailoring tips** (Option B) | Medium |
| 3 | **Experience Bank**, light and optional | Medium |
| Later | Letter Brief, Copy text, story developer, contacts and thank-you notes, mock interviews (§7) | — |

---

## 4. Phase 1: Skills from the resume

**Today:** Profile has a separate, hand-picked skills list (`skills_json`, REQ-PROF-03). Nothing else in the app uses it, and it can disagree with the resume.

**Decided (November 28, 2026):** the resume is the source of truth, so the separate pick list goes away. The skills shown in Profile are read from the resume.

- **REQ-SKL-01:** The Profile shall show **Skills on your resume**: the software, tools, codes and standards, and test methods found in the Master Resume, grouped by kind. It shall be read-only, and refresh whenever it changes.
- **REQ-SKL-02:** Finding skills shall be plain code (no AI and no cost), using the same software, credential and standards lists as the quality checks, matching case-insensitively and tolerating spacing differences ("Civil3D" = "Civil 3D").
- **REQ-SKL-03:** To add or remove a skill, the student edits the resume (in their own file, then re-uploads, or in the app's resume text). The Profile shall say so.
- **REQ-SKL-04:** The hand-picked skills list shall be removed from Profile. Any skills already saved there that aren't on the resume shall be shown once, as "Not on your resume: add them to your resume if they're real", then dropped.
- **REQ-SKL-05:** This replaces the skills part of REQ-PROF-03 in `SPEC.md`.

**Ramifications:** none outside Profile; no other feature reads the old list.

---

## 5. Phase 2: Resume improvement by sub-discipline, star ratings and tailoring (Option B)

**Decided (November 28, 2026):**
- The app keeps **one** resume, the Master Resume, as today. It does not store versions.
- Students may keep a version per sub-discipline **in their own files** (e.g. `Resume_Structural.docx`). The app helps by producing a **to-do list** for each sub-discipline.
- Suggestions come from that sub-discipline's **top 3–4 postings, chosen by star rating**.
- Accepting a suggestion changes nothing in the app's resume text; it goes on a to-do list.

**Why versions are worth it, and why the app doesn't store them:** a comparison of 9 saved-search postings (3 each in Construction Management, Structural and Water Resources) against the test resume showed the same facts should lead differently: job-site work first for CM, the truss analysis project first for Structural, the stormwater work first for Water. Every difference was order and emphasis, never new content. So a version is "tailoring done once per sub-discipline", and every version stays checkable against the one Master Resume.

### 5.1 Star ratings

- **REQ-RES-01:** Each opportunity shall have a 1–5 star rating, shown in My Applications and on the opportunity.
- **REQ-RES-02:** WHEN a fit check completes on an opportunity the student hasn't rated, the application shall set the stars from the match level: Strong 4, Moderate 3, Stretch 2. Stars the student set by hand shall never be overwritten.
- **REQ-RES-03:** The student shall be able to change the stars at any time; hand-set stars shall be marked as theirs.
- **REQ-RES-04 (explained):** Next to the stars, the application shall explain in one line what they're for: "Stars tell the app which postings matter most to you. **Improve my resume** learns from your top-starred postings in each sub-discipline. Fit checks set them; change them anytime." The same text shall appear as a tooltip wherever stars appear.

### 5.2 Improve my resume for a sub-discipline

- **REQ-RES-05:** WHEN the student clicks **Improve my resume** in Profile, the application shall ask which sub-discipline to improve it for (or **All**), then pre-select up to 4 saved postings in it, highest stars first and then the most recently saved, and let the student tick or untick them before running.
- **REQ-RES-06:** The application shall review the Master Resume against the chosen postings' requirements and fit checks, using the analysis model, and return 3–10 suggestions validated against a Zod schema. Each has a type (Order, Emphasis, Wording or Cut), the exact original text, the change, a one-sentence reason, and where it applies the pattern behind it ("3 of these 4 postings mention field engineering").
- **REQ-RES-07:** IF a suggestion adds a tool, skill, credential, number, employer, date or experience that the Master Resume doesn't contain, THEN the application shall drop it before showing it (the same screens as letter review suggestions). A suggestion may reorder, emphasize, reword or cut.
- **REQ-RES-08 (to-do list):** Accepting a suggestion shall not change the resume text in the app. Accepted suggestions go on a **to-do list for that sub-discipline** (e.g. "Structural version: 5 changes"), which the student ticks off while editing their own file, with **Copy my to-do list** for plain text. Dismissed suggestions are not shown again for the same text.
- **REQ-RES-09:** Running **Improve my resume** again for the same sub-discipline shall keep open to-do items and add only new suggestions.
- **REQ-RES-10:** WHEN the student uploads a new Master Resume, the application shall mark to-do items whose change now appears in it as done. (Items for a sub-discipline version stay open: those live in the student's own file.)

### 5.3 Tailor for one application

- **REQ-RES-11:** WHEN the student clicks **Tailoring tips** on an opportunity, the application shall return 3–5 small changes for this posting (order, emphasis, wording using the posting's terms, or cut), validated against a Zod schema, analysis model. IF a to-do list exists for the posting's sub-discipline, THEN the tips shall build on it rather than repeat it.
- **REQ-RES-12:** Tailoring tips shall never add anything the Master Resume doesn't contain (the REQ-RES-07 screens apply).
- **REQ-RES-13:** The tips shall be saved per opportunity as a checklist. No resume copy is stored.
- **REQ-RES-14:** Each opportunity shall have a **Resume sent** record: a label or file name (e.g. "Resume_Structural.docx"), the date and an optional note. My Applications shall show it.

**Ramifications:**
- Fit checks, letters and every honesty check keep using the one Master Resume, unchanged. Because each version only reorders, rewords or cuts it, letters stay honest whichever version the student sends.
- New data: a star rating on each opportunity, to-do lists per sub-discipline, tailoring checklists and "Resume sent" records per opportunity. No change to how the resume is stored.

**Cost:** one analysis call per **Improve my resume** and per **Tailoring tips**, about $0.01–0.03 each with default models.

---

## 6. Phase 3: Experience Bank (replaces REQ-CLG-02, 03, 05)

**Decided (November 28, 2026):** keep it light. Asking students to write detailed interview stories before they can draft a letter is a friction point. The bank is **optional and never blocks a letter**; "Fill from my resume" does most of the typing. Interview-story features are potential enhancements (§10).

### 6.1 Fields

| Field | Tier | Notes |
|---|---|---|
| Title | Required | e.g. "Campus intersection redesign" |
| Type | Required | Course project, Lab, Capstone / senior design, Research, Club / competition, Internship, Job (any field), Volunteer, Personal project |
| When | Optional | Term or dates |
| What I did | **Required** | The student's own actions, in their words. Pre-filled from the resume. |
| Why it mattered / what I learned | Recommended | The one thing a resume leaves out, and what lifts a letter to 4/4 |
| Result | Optional | Outcome or deliverable; numbers where real |
| Tools and methods | Optional | Pre-filled from the resume |

### 6.2 Requirements

- **REQ-BANK-01** *(was REQ-CLG-02)*: The application shall provide an Experience Bank, reachable from Profile, where the student can add, edit, reorder and delete entries with the fields in §6.1.
- **REQ-BANK-02** *(was REQ-CLG-03)*: WHEN the student chooses **Fill from my resume**, the application shall propose entries extracted from the Master Resume only, validated against a Zod schema, and add an entry only after the student confirms it.
- **REQ-BANK-03:** The bank shall be optional. Drafting a letter shall never be blocked by an empty bank; without it, letters use the resume as today.
- **REQ-BANK-04** *(was REQ-CLG-05)*: WHEN the student drafts a letter, the application shall pick the one or two entries that best match the posting, show which ones it used, and let the student change the choice.
- **REQ-BANK-05:** Bank entries shall count as sources in the claim trace (a "bank" source). Tools and skills still count only if they're on the resume (REQ-SKL).
- **REQ-BANK-06:** WHERE an entry has no "Why it mattered", the application shall show it as a gentle prompt ("Add one sentence on why this mattered for stronger letters"), never as a blocker.

**Ramifications:** the claim trace gains a "bank" source and the writer gets the chosen entries. Because tools must still be on the resume, Gate 1 doesn't change.

---

## 6a. Build detail for Phases 1–3

*Tightened November 28, 2026. Each phase is built, typechecked, code-reviewed and tested in the app before the next starts (CLAUDE.md workflow). Work happens on a new branch, `feat/resume-tools`, from `feat/cover-letters`.*

### Phase 1: Skills from the resume

**Screen:** Profile's "Technical software & skills" card becomes **Skills on your resume**, a read-only list grouped as *Software*, *Codes and standards*, *Field and lab methods* and *Credentials*. Below it: "To change these, update your resume and upload it again." With no resume: "Upload your Master Resume to see the skills it lists."

**How skills are found:** plain matching against fixed lists in `src/shared/letterQuality.ts`. It uses Gate 1's software list plus extra names that Gate 1 deliberately doesn't check (so a letter may still say "I want to learn HCSS"). The extra list adds the names seen in saved postings: QGIS, RAM, Rhino, Grasshopper, HCSS, InfoWorks ICM, SRH-2D, Google Sheets, SketchUp, AutoTURN. A new field-and-lab list covers common test methods (total station, slump test, compaction / Proctor, sieve analysis, strain gauge, GPS / GNSS surveying, drone surveying). Anything on the resume that no list knows won't appear: a known limitation, fixed by extending the lists.

**Data:** none new. The old `skills_json` column stays in the database (unused) so nothing breaks; old skills not found on the resume are shown once (REQ-SKL-04), then the notice is dismissed for good.

**Errors and edge cases:** no resume (message above); a resume with no recognized skills ("We didn't find any skills we recognize. Check your resume's skills section"); the paste fallback works the same as upload.

**Done when:** the test resume shows AutoCAD, Civil 3D, ArcGIS, QGIS, Bluebeam Revu, MATLAB, Excel, Python, total station, compaction, slump test and sieve analysis, and nothing it doesn't list; the old card is gone; typecheck, lint and build pass.

### Phase 2: Stars, Improve my resume, tailoring tips

**Screens:**
- **Stars** on each opportunity card in My Applications and in its detail view, keyboard-operable (arrow keys), with the one-line explanation (REQ-RES-04).
- **Improve my resume** card in Profile, under the resume: sub-discipline picker (the student's sub-disciplines from saved opportunities, plus **All**) → posting checklist (up to 4 pre-selected) → **Get suggestions** → suggestions with **Add to to-do list** / **Dismiss** → the to-do list per sub-discipline with check-offs and **Copy my to-do list**.
- **Tailoring tips** and **Resume sent** in the opportunity's detail view, next to the fit check.

**Data (one migration):** `opportunities.stars` (1–5 or null) and `stars_by_student` (flag); `opportunities.tailoring_json` (tips and their check-offs); `opportunities.resume_sent_json` (label, date, note); app setting `resume_todos` (to-do items by sub-discipline, with status and the resume version they were made against).

**AI calls:** **Improve my resume** and **Tailoring tips** each use one analysis-model call through `aiService`, validated with Zod, with the same honesty screens as Review & Tailor (unsupported terms, banned phrases), plus a check that each suggestion's "original" text really appears in the resume. Both are added to the Settings cost estimate.

**Errors and edge cases:** no resume → link to Profile; no saved postings in the chosen sub-discipline → "Save a posting in this sub-discipline first"; postings without extracted requirements are still usable (description only), with a note; no AI key, rate limits and network loss show the existing messages; a busy request can't be started twice.

**Done when:**
- A fit check sets stars, and hand-set stars survive another fit check.
- **Improve my resume** for Construction Management on the test data suggests leading with the Fresco job, and offers nothing that isn't on the resume.
- Accepting adds to the to-do list without changing the resume text.
- Tailoring tips for Skanska build on the CM to-do list.
- Code review done.

### Phase 3: Experience Bank

**Screen:** an **Experience Bank** page reached from Profile ("Your experiences: optional, makes letters stronger"). Entry list with add / edit / delete / reorder (keyboard: move up / move down buttons), an editor with the six fields, and **Fill from my resume** showing proposed entries to accept one by one.

**Data (one migration):** `experiences` table (id, title, type, when, what_i_did, why_it_mattered, result, tools_json, sort_order, created_at, updated_at).

**Letters:** the draft and the review loop get the one or two best-matching entries (picked by plain keyword overlap with the posting, no extra AI call); the claim trace gains a "bank" source; the Workshop shows "Using: Campus intersection redesign, Fresco Designs" with **Change**.

**Errors and edge cases:** an empty bank never blocks a draft; Fill from my resume with no resume links to Profile; proposals that name tools not on the resume are dropped.

**Done when:**
- Fill from my resume proposes the test resume's four experiences.
- A draft for Skanska uses the Fresco entry's "why it mattered" sentence, and the claim trace marks it as "bank".
- An empty bank drafts exactly as today.
- Code review done.

---

## 7. Potential enhancements (later; not in the next build)

Kept as notes from the November 28, 2026 discussion, to address after Phases 1–3. Full draft wording is in this file's git history (commit `3f1e537`).

- **Letter Brief with a focus point** (was letter step 5, REQ-CLG-04): a "Before we write" panel per application with the recipient's name, a personal connection, and a **Focus on** picker for a project, accomplishment or product the research found (or the student's own item with a link), followed by **Why does this matter to you?** Student entries count as sources.
- **Copy text** (REQ-CLG-24): copy the whole letter for pasting into online forms. Small; could be pulled forward at any time.
- **Story developer for interviews:** extra Experience Bank fields (Situation, interview themes, two-minute version) and a **Help me develop this story** helper that asks follow-up questions.
- **Contacts and meetings log, interview prep sheet, thank-you notes:** who the student met, notes, a prep page before interviews, and 100–200 word thank-you notes that cite a point from the meeting. Copy-and-paste only, no email sending.
- **Mock interviews:** text first, 5–8 questions per session, feedback using only the student's own facts, and a cost estimate before starting. Voice later.

---

## 8. Open questions

None for Phases 1–2 (all decided November 28, 2026).

## 9. Deferred

- **Storing resume versions in the app** (per sub-discipline or per application, Option C): stored copies, automatic matching, formatting and export. Revisit if students want the app to hold their files.
- **Re-upload reminder** when the in-app resume text and the student's file may have drifted apart.
- **Voice mock interviews.**
- **Office-specific firm research** (parked in the letter doc).

---

## Set aside from version 0.1.1 (to consider later)

**Decided (November 28, 2026):** this version became the new code base. These parts of 0.1.1 were not carried over; their code remains in Git under the tag `v0.1.1`.

- ASCE-based cover letter framework and its checklist (`letter-checks.ts`), including the keyword and numbers checks
- `[Add: ...]` fill-in placeholders, and the bullets option for drafts
- "Nordic Pine & Glassmorphic" look, its design rules in `CLAUDE.md`, and the accent color choice
- Fixed window where only the views scroll

Carried over: SignPath code-signing setup, the release workflow, the license and the code signing policy.
