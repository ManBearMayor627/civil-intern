# CivilIntern: Phase 2 Requirements (Draft for Discussion)

**Status:** Draft, November 28, 2026. Next build: Phases 1–3; Phase 2 has two open questions (§8). Extends `SPEC.md` and `docs/cover-letter-requirements.md` (the "letter doc"), using the same EARS notation.
**Replaces:** in the letter doc, build steps 4 and 5 (§8), the Experience Bank and Letter Brief designs (§3.2, §3.3) and REQ-CLG-02–05. Those requirements are carried forward here, expanded. REQ-CLG-24 (Copy text) moves to Phase 4.

---

## 1. Goal

Help students across the whole search, not only the cover letter:

1. Make the **resume** as strong as the letters, because every application needs one and many don't ask for a letter.
2. Capture the student's **stories** once and use them for letters now and interviews later.
3. Support what happens **after** applying: the people met, the thank-you notes and the interviews.

## 2. Principles (apply to every phase)

- **The Master Resume is the source of truth.** Employers only ever see the resume, so every honesty check compares against it (plus the student's own Experience and Story Bank and Letter Brief entries, where stated below). Profile settings never count as proof.
- **Nothing invented.** AI may reorder, cut, reword or ask questions. It never adds experience, skills, tools, numbers or credentials the student didn't provide.
- **Suggestions, not silent edits.** Every AI change is shown as a suggestion the student accepts or dismisses, as in Review & Tailor today.
- **The student's own words.** Where a feature asks the student to explain something ("why this matters to me", "what I did"), the AI may tighten the wording but never replaces the meaning.
- **Local and private.** Everything stays in the local database. Text is sent to the student's AI provider only for the action they start, and the app says so where personal notes are involved (Phase 5).
- **Cost shown up front.** Each new AI action appears in the Settings cost estimate.

## 3. Build order

| Phase | What | Size |
|---|---|---|
| 1 | **Skills from the resume** (replaces the hand-picked list) | Small |
| 2 | **Resume improvement and tailoring** (Option B) | Medium |
| 3 | **Experience Bank**, light and optional | Medium |
| Later | Letter Brief, Copy text, story developer, contacts and thank-you notes, mock interviews (§7) | — |

---

## 4. Phase 1: Skills from the resume

**Today:** Profile has a separate, hand-picked skills list (`skills_json`, REQ-PROF-03). Nothing else in the app uses it, and it can disagree with the resume.

**Decided (November 28, 2026):** the resume is the source of truth, so the separate pick list goes away. The skills shown in Profile are read from the resume.

- **REQ-SKL-01:** The Profile shall show **Skills on your resume**: the software, tools, codes and standards, and test methods found in the Master Resume, grouped by kind. It shall be read-only, and refresh whenever the Master Resume changes.
- **REQ-SKL-02:** Finding skills shall be plain code (no AI and no cost), using the same software, credential and standards lists as the quality checks, matching case-insensitively and tolerating spacing differences ("Civil3D" = "Civil 3D").
- **REQ-SKL-03:** To add or remove a skill, the student edits the resume (in their own file, then re-uploads, or in the app's resume text). The Profile shall say so.
- **REQ-SKL-04:** The hand-picked skills list shall be removed from Profile. Any skills already saved there that aren't on the resume shall be shown once, as "Not on your resume: add them to your resume if they're real", then dropped.
- **REQ-SKL-05:** This replaces the skills part of REQ-PROF-03 in `SPEC.md`.

**Ramifications:** none outside Profile; no other feature reads the old list.

---

## 5. Phase 2: Resume improvement and tailoring (Option B)

One master resume, improved once, plus small per-application tailoring tips. **The app does not store a copy of the resume per application.** (Option C, full tailored copies inside the app, is deferred; see §11.)

### 5.1 Improve the master resume

- **REQ-RES-01:** WHEN the student clicks **Improve my resume** in Profile, the application shall review the Master Resume against the requirements of all saved opportunities and their fit checks, using the analysis model, and return 3–10 suggestions validated against a Zod schema. Each suggestion has a type (Wording, Framing, Order or Skills), the exact original text, the replacement and a one-sentence reason.
- **REQ-RES-02:** The application shall show **patterns across postings** with each relevant suggestion, for example "6 of your 9 saved postings mention field engineering".
- **REQ-RES-03:** IF a suggestion adds a tool, skill, credential, number, employer, date or experience that the Master Resume doesn't contain, THEN the application shall drop it before showing it (the same screens as review suggestions: unsupported terms, banned phrases). A suggestion may reword, reframe, reorder or cut.
- **REQ-RES-04:** WHEN the student accepts a suggestion, the application shall apply it to the Master Resume text saved in the app and remind the student to make the same change in their own resume file. The student can undo it. Dismissed suggestions are not shown again for the same text.
- **REQ-RES-05:** The application shall provide **Copy my changes**, which copies a plain list of the accepted changes ("Replace … with …") for updating their own file.
- **REQ-RES-06:** WHEN the Master Resume changes, existing fit checks shall show as out of date (existing `resumeUpdatedAt` behavior).

### 5.2 Tailor for one application

- **REQ-RES-07:** WHEN the student clicks **Tailoring tips** on an opportunity, the application shall return 3–5 small changes for this posting, each one of: reorder (move a project or bullet up), emphasize (lead with a skill or project), reword (use the posting's term for something the resume already shows) or cut (drop something irrelevant to make room). Validated against a Zod schema, analysis model.
- **REQ-RES-08:** Tailoring tips shall never add anything the Master Resume doesn't contain (the REQ-RES-03 screens apply).
- **REQ-RES-09:** The tips shall be saved per opportunity as a checklist the student ticks off as they edit their own file. No resume copy is stored.
- **REQ-RES-10:** Each opportunity shall have a **Resume sent** record: a label or file name (e.g. "Resume_Skanska.docx"), the date and an optional note. My Applications shall show it.

**Ramifications:**
- Letters, fact checks and tailoring all compare against the one master, so they stay consistent whichever version the student sends.
- The extracted resume text in the app can drift from the student's own file if they edit one and not the other. REQ-RES-04 and 05 reduce this; a "re-upload" reminder could follow later.
- Accepted master changes alter the text that letters are checked against, so a letter drafted before the change may show new flags. That is correct behavior.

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

## 7. Potential enhancements (later; not in the next build)

Kept as notes from the November 28, 2026 discussion, to address after Phases 1–3. Full draft wording is in this file's git history (commit `3f1e537`).

- **Letter Brief with a focus point** (was letter step 5, REQ-CLG-04): a "Before we write" panel per application with the recipient's name, a personal connection, and a **Focus on** picker for a project, accomplishment or product the research found (or the student's own item with a link), followed by **Why does this matter to you?** Student entries count as sources.
- **Copy text** (REQ-CLG-24): copy the whole letter for pasting into online forms. Small; could be pulled forward at any time.
- **Story developer for interviews:** extra Experience Bank fields (Situation, interview themes, two-minute version) and a **Help me develop this story** helper that asks follow-up questions.
- **Contacts and meetings log, interview prep sheet, thank-you notes:** who the student met, notes, a prep page before interviews, and 100–200 word thank-you notes that cite a point from the meeting. Copy-and-paste only, no email sending.
- **Mock interviews:** text first, 5–8 questions per session, feedback using only the student's own facts, and a cost estimate before starting. Voice later.

---

## 8. Open questions

1. **Phase 2:** Should accepting a master-resume suggestion change the app's saved resume text right away (as written in REQ-RES-04), or only collect the change for the student to apply in their own file and re-upload?
2. **Phase 2:** Should **Improve my resume** look at all saved opportunities, or let the student choose which (for example only Construction Management postings)?

## 9. Deferred

- **Full tailored resume per application (Option C):** stored copies, formatting and export. Revisit if students want the app to hold their files.
- **Re-upload reminder** when the in-app resume text and the student's file may have drifted apart.
- **Voice mock interviews.**
- **Office-specific firm research** (parked in the letter doc).
