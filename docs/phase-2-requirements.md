# CivilIntern: Phase 2 Requirements (Draft for Discussion)

**Status:** Draft, November 28, 2026. Next build: Phases 1–3, decisions recorded; requirements to be tightened before building. Extends `SPEC.md` and `docs/cover-letter-requirements.md` (the "letter doc"), using the same EARS notation.
**Replaces:** in the letter doc, build steps 4 and 5 (§8), the Experience Bank and Letter Brief designs (§3.2, §3.3) and REQ-CLG-02–05. Those requirements are carried forward here, expanded. REQ-CLG-24 (Copy text) moves to Phase 4.

---

## 1. Goal

Help students across the whole search, not only the cover letter:

1. Make the **resume** as strong as the letters, because every application needs one and many don't ask for a letter.
2. Capture the student's **stories** once and use them for letters now and interviews later.
3. Support what happens **after** applying: the people met, the thank-you notes and the interviews.

## 2. Principles (apply to every phase)

- **The Base resume is the source of truth.** Employers only ever see a resume, so every honesty check compares against the student's complete Base resume (plus their own Experience Bank entries, where stated below). Sub-discipline versions may reorder, reword or cut the Base, never add to it. Profile settings never count as proof.
- **Nothing invented.** AI may reorder, cut, reword or ask questions. It never adds experience, skills, tools, numbers or credentials the student didn't provide.
- **Suggestions, not silent edits.** Every AI change is shown as a suggestion the student accepts or dismisses, as in Review & Tailor today.
- **The student's own words.** Where a feature asks the student to explain something ("why this matters to me", "what I did"), the AI may tighten the wording but never replaces the meaning.
- **Local and private.** Everything stays in the local database. Text is sent to the student's AI provider only for the action they start, and the app says so where personal notes are involved (Phase 5).
- **Cost shown up front.** Each new AI action appears in the Settings cost estimate.

## 3. Build order

| Phase | What | Size |
|---|---|---|
| 1 | **Skills from the resume** (replaces the hand-picked list) | Small |
| 2 | **Resumes by sub-discipline, star ratings, improvement and tailoring** (Option B) | Large |
| 3 | **Experience Bank**, light and optional | Medium |
| Later | Letter Brief, Copy text, story developer, contacts and thank-you notes, mock interviews (§7) | — |

---

## 4. Phase 1: Skills from the resume

**Today:** Profile has a separate, hand-picked skills list (`skills_json`, REQ-PROF-03). Nothing else in the app uses it, and it can disagree with the resume.

**Decided (November 28, 2026):** the resume is the source of truth, so the separate pick list goes away. The skills shown in Profile are read from the resume.

- **REQ-SKL-01:** The Profile shall show **Skills on your resume**: the software, tools, codes and standards, and test methods found in the Master Resume (the Base resume after Phase 2), grouped by kind. It shall be read-only, and refresh whenever it changes.
- **REQ-SKL-02:** Finding skills shall be plain code (no AI and no cost), using the same software, credential and standards lists as the quality checks, matching case-insensitively and tolerating spacing differences ("Civil3D" = "Civil 3D").
- **REQ-SKL-03:** To add or remove a skill, the student edits the resume (in their own file, then re-uploads, or in the app's resume text). The Profile shall say so.
- **REQ-SKL-04:** The hand-picked skills list shall be removed from Profile. Any skills already saved there that aren't on the resume shall be shown once, as "Not on your resume: add them to your resume if they're real", then dropped.
- **REQ-SKL-05:** This replaces the skills part of REQ-PROF-03 in `SPEC.md`.

**Ramifications:** none outside Profile; no other feature reads the old list.

---

## 5. Phase 2: Resumes by sub-discipline, improvement and tailoring (Option B)

**Decided (November 28, 2026):**
- A student keeps a **Base** resume plus an optional version per sub-discipline they target (up to 3).
- The app picks the matching version for each posting automatically, falling back to the Base.
- **Improve my resume** works on one resume at a time, learning from that sub-discipline's top 3–4 postings, chosen by a **star rating**.
- Accepting a suggestion changes nothing in the app: it goes on a to-do list, the student edits their own file and uploads it again.
- The app never stores a resume per application. (Option C, full tailored copies, is deferred; see §9.)

### 5.1 My resumes

- **REQ-RES-01:** Profile shall have a **My resumes** section holding one **Base** resume (required, the complete record of everything the student has done) and up to 3 **sub-discipline versions**, each uploaded as its own `.pdf` or `.docx` (same extraction and paste fallback as REQ-PROF-01–02) and tagged with one or more sub-disciplines. A sub-discipline may belong to only one version.
- **REQ-RES-02:** The existing Master Resume shall become the Base on upgrade, with no action from the student.
- **REQ-RES-03 (matching):** For every fit check, letter draft, letter check and tailoring tip, the application shall use the version tagged with the posting's sub-discipline, and the Base when none matches. The opportunity shall show which resume it uses ("Uses your Structural resume").
- **REQ-RES-04 (honesty):** All honesty checks (Gate 1, the claim trace, resume suggestions) shall compare against the **Base**. WHEN a sub-discipline version is uploaded or replaced, the application shall list anything in it that the Base doesn't contain ("Not in your Base resume: …") so the student can add it to the Base or remove it from the version.
- **REQ-RES-05:** WHEN a resume is replaced, existing fit checks that used it shall show as out of date (existing `resumeUpdatedAt` behavior, per resume).
- **REQ-RES-06:** Phase 1's **Skills on your resume** list shall show the Base's skills, with each version's differences noted.

### 5.2 Star ratings

- **REQ-RES-07:** Each opportunity shall have a 1–5 star rating, shown in My Applications and on the opportunity.
- **REQ-RES-08:** WHEN a fit check completes on an opportunity the student hasn't rated, the application shall set the stars from the match level: Strong 4, Moderate 3, Stretch 2. Stars the student set by hand shall never be overwritten.
- **REQ-RES-09:** The student shall be able to change the stars at any time. Hand-set stars shall be marked as theirs.
- **REQ-RES-10 (explained):** Next to the stars, the application shall explain in one line what they are for: "Stars tell the app which postings matter most to you. **Improve my resume** learns from your top-starred postings in each sub-discipline. Fit checks set them; change them anytime." The same text shall appear as a tooltip wherever stars appear.

### 5.3 Improve one resume

- **REQ-RES-11:** WHEN the student clicks **Improve this resume** on a sub-discipline version (or the Base), the application shall pre-select up to 4 postings in that sub-discipline (for the Base, across all), highest stars first and then the most recently saved, and let the student tick or untick them before running.
- **REQ-RES-12:** The application shall review that resume against the chosen postings' requirements and fit checks, using the analysis model, and return 3–10 suggestions validated against a Zod schema. Each has a type (Wording, Framing, Order or Skills), the exact original text, the replacement, a one-sentence reason, and, where it applies, the pattern behind it ("3 of these 4 postings mention field engineering").
- **REQ-RES-13:** IF a suggestion adds a tool, skill, credential, number, employer, date or experience that the Base doesn't contain, THEN the application shall drop it before showing it (the same screens as letter review suggestions). A suggestion may reword, reframe, reorder or cut.
- **REQ-RES-14 (to-do list):** Accepting a suggestion shall not change any resume text in the app. Accepted suggestions go on that resume's **To-do list**, which the student ticks off while editing their own file, with **Copy my to-do list** for plain text. Dismissed suggestions are not shown again for the same text.
- **REQ-RES-15:** WHEN the student uploads a new file for that resume, the application shall mark to-do items whose new text now appears as done, and clear the rest after asking.
- **REQ-RES-16:** WHILE a resume has open to-do items, the application shall show a reminder on it ("3 changes to make in your file, then upload it again").

### 5.4 Tailor for one application

- **REQ-RES-17:** WHEN the student clicks **Tailoring tips** on an opportunity, the application shall return 3–5 small changes to the matched resume (REQ-RES-03) for this posting, each one of: reorder, emphasize, reword (using the posting's term for something the resume already shows) or cut. Validated against a Zod schema, analysis model.
- **REQ-RES-18:** Tailoring tips shall never add anything the Base doesn't contain (the REQ-RES-13 screens apply).
- **REQ-RES-19:** The tips shall be saved per opportunity as a checklist. No resume copy is stored.
- **REQ-RES-20:** Each opportunity shall have a **Resume sent** record: which resume it started from, a label or file name (e.g. "Resume_Skanska.docx"), the date and an optional note. My Applications shall show it.

**Ramifications:**
- **The biggest change in this phase:** every feature that reads "the Master Resume" today (fit check, letter draft, Review & Tailor, the five gates, the claim trace, the Workshop's live checks) must ask "which resume for this posting?", and the honesty checks must use the Base. The database stores one master today; it needs a resumes table (or a sub-discipline column on documents) and a migration that turns the current master into the Base.
- Because the app's text changes only on upload, the app always matches the files the student actually has.
- Stars become a new opportunity field, also useful later for sorting My Applications.

**Cost:** one analysis call per **Improve this resume** and per **Tailoring tips**, about $0.01–0.03 each with default models.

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
- **REQ-BANK-02** *(was REQ-CLG-03)*: WHEN the student chooses **Fill from my resume**, the application shall propose entries extracted from the Base resume only, validated against a Zod schema, and add an entry only after the student confirms it.
- **REQ-BANK-03:** The bank shall be optional. Drafting a letter shall never be blocked by an empty bank; without it, letters use the resume as today.
- **REQ-BANK-04** *(was REQ-CLG-05)*: WHEN the student drafts a letter, the application shall pick the one or two entries that best match the posting, show which ones it used, and let the student change the choice.
- **REQ-BANK-05:** Bank entries shall count as sources in the claim trace (a "bank" source). Tools and skills still count only if they're on the resume (REQ-SKL).
- **REQ-BANK-06:** WHERE an entry has no "Why it mattered", the application shall show it as a gentle prompt ("Add one sentence on why this mattered for stronger letters"), never as a blocker.

**Ramifications:** the claim trace gains a "bank" source and the writer gets the chosen entries. Because tools must still be on the resume, Gate 1 doesn't change.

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

- **Full tailored resume per application (Option C):** stored copies, formatting and export. Revisit if students want the app to hold their files.
- **Re-upload reminder** when the in-app resume text and the student's file may have drifted apart.
- **Voice mock interviews.**
- **Office-specific firm research** (parked in the letter doc).
