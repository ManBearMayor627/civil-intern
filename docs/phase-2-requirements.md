# CivilIntern: Phase 2 Requirements (Draft for Discussion)

**Status:** Draft, November 28, 2026. Not yet agreed for build. Extends `SPEC.md` and `docs/cover-letter-requirements.md` (the "letter doc"), using the same EARS notation.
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

| Phase | What | Why this order | Size |
|---|---|---|---|
| 1 | **Skills check:** Profile skills vs. the resume | Quick and free (no AI); fixes a hidden inconsistency | Small |
| 2 | **Resume improvement and tailoring** (Option B) | Highest impact during application season | Medium |
| 3 | **Experience and Story Bank** (was letter step 4) | Serves letters now and interviews later; fields decided before build | Large |
| 4 | **Letter Brief with focus point, plus Copy text** (was letter step 5) | Small additions to planned work | Medium |
| 5 | **Contacts and meetings log, then thank-you letters** | Needed by January, when interviews start | Medium |
| 6 | **Mock interviews** | Builds on the Story Bank and contacts | Large |

---

## 4. Phase 1: Skills check

**Today:** the Profile skills list (`skills_json`, REQ-PROF-03) isn't used by any AI feature or check, and nothing compares it with the resume. A skill picked in Profile but missing from the resume is flagged as "invented" when it appears in a letter.

- **REQ-SKL-01:** WHEN the student opens Profile, OR saves the Master Resume or the skills list, the application shall compare the skills list with the Master Resume and show two lists: **In your skills but not on your resume**, and **On your resume but not in your skills**.
- **REQ-SKL-02:** The comparison shall be plain code (no AI and no cost). It shall match names case-insensitively and tolerate spacing and punctuation differences ("Civil3D" = "Civil 3D"), using the same software list as the quality checks.
- **REQ-SKL-03:** For each item on your resume but not in your skills, the application shall offer **Add to my skills** in one click.
- **REQ-SKL-04:** For each item in your skills but not on your resume, the application shall explain that letters and resume suggestions can't mention it until it's on the resume, and offer **Remove from my skills**. It shall never add anything to the resume.
- **REQ-SKL-05:** Profile skills shall never count as support in the honesty checks (Gate 1, the claim trace, resume suggestions).

**Ramifications:** none outside Profile. Phase 3 extends REQ-SKL-01 with a third list (tools in the Story Bank but not on the resume).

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

## 6. Phase 3: Experience and Story Bank (replaces REQ-CLG-02, 03, 05)

The letter doc's Experience Bank, designed from the start to also serve interviews. Each entry is a story in the standard interview shape (Situation, Task, Action, Result), written in the student's words.

### 6.1 Fields

| Field | Tier | Used in | Notes |
|---|---|---|---|
| Title | Required | All | e.g. "Campus intersection redesign" |
| Type | Required | All | Course project, Lab, Capstone / senior design, Research, Club / competition, Internship, Job (any field), Volunteer, Personal project |
| When | Recommended | Letters, interviews | Term or dates |
| Situation / challenge | Recommended | Letters, interviews | What needed solving, and what made it hard |
| What I did | **Required** | Letters, interviews | The student's own actions, in their words |
| Result | Recommended | Letters, interviews | Outcome or deliverable; numbers where real |
| What I learned / would do differently | Optional | Letters, interviews | The insight that makes a 4/4 letter and a strong interview answer |
| Tools and methods | Recommended | Letters, Phase 1 | Software, codes and standards, test methods |
| Traits shown | Optional | Letters | Teamwork, Safety, Constructability, Code awareness, Reliability, Self-taught a tool, Handled ambiguity, Leadership, Client contact |
| Interview questions it answers | Optional | Interviews | Themes: Teamwork, Conflict, Failure or mistake, Leadership, Deadline pressure, Safety, Learning something new, Technical problem-solving |
| Two-minute version | Optional | Interviews | A spoken-length summary, written or tightened from the fields above |
| Sub-disciplines | Optional | Letters | Tags to match postings |

### 6.2 Requirements

- **REQ-BANK-01** *(was REQ-CLG-02)*: The application shall provide an Experience and Story Bank, reachable from Profile, where the student can add, edit, reorder and delete entries with the fields in §6.1.
- **REQ-BANK-02** *(was REQ-CLG-03)*: WHEN the student chooses **Fill from my resume**, the application shall propose entries extracted from the Master Resume only, validated against a Zod schema, and add an entry only after the student confirms it.
- **REQ-BANK-03 (story developer):** WHEN the student clicks **Help me develop this story** on an entry, the application shall ask 2–4 follow-up questions about what's missing (for example "What went wrong, and what did you change?" or "What was the result in numbers?"). The student answers in their own words. The AI may then suggest tightened wording for the fields, built only from the student's answers.
- **REQ-BANK-04:** WHERE an entry has Situation, What I did and Result, the application shall offer **Draft my two-minute version**, built only from the entry's own fields, for the student to edit.
- **REQ-BANK-05** *(was REQ-CLG-05)*: WHEN a Letter Brief opens (Phase 4), the application shall suggest the one or two entries that best match the posting, and let the student change the choice.
- **REQ-BANK-06:** Bank entries shall count as sources in the honesty checks: Gate 1 accepts tools named in the bank, and the claim trace adds a "bank" source.
- **REQ-BANK-07:** The Profile skills check (REQ-SKL-01) shall add a third list: **Tools in your Story Bank but not on your resume**, with a reminder to add them to the resume if they're real.
- **REQ-BANK-08:** The letter readiness check shall recommend at least one technical entry and one work entry, as in the letter doc §3.2.

**Ramifications:**
- The claim trace schema, the writer's sources and Gate 1's support text all gain the bank. This is the largest change to the letter engine since step 3.
- Letters can then mention a tool from the bank that isn't on the resume. REQ-BANK-07 nudges the student to add it to the resume, so what the letter says and what the resume shows stay aligned.

---

## 7. Phase 4: Letter Brief with focus point, plus Copy text (replaces REQ-CLG-04)

The letter doc's Brief (§3.3) with three additions: a richer focus picker, the "why it matters to me" prompt, and student-entered firm facts counting as sources.

- **REQ-BRF-01** *(was REQ-CLG-04)*: The application shall provide a Letter Brief per opportunity as a collapsible "Before we write" panel above the editor, with the fields in the letter doc §3.3, pre-filling the office from the opportunity.
- **REQ-BRF-02 (focus point):** The Brief shall offer a **Focus on** picker listing what the firm research found (projects, accomplishments, products or services, practice areas), plus **Something else**, where the student describes their own item and may add a source link.
- **REQ-BRF-03 (why it matters):** WHEN the student picks a focus point, the application shall ask **Why does this matter to you?** If the answer is blank, the application shall warn that the opening will be more generic, and let the student generate anyway.
- **REQ-BRF-04:** IF no focus point is picked, THEN the draft shall stay broader (as today: a cited dossier project, chosen by the writer).
- **REQ-BRF-05:** Brief entries shall count as sources in the claim trace (a "brief" source): the student's own firm item, why-it-matters text, personal connection and recipient name.
- **REQ-BRF-06** *(was REQ-CLG-24)*: The Workshop shall provide **Copy text**, which copies the full letter as plain text and confirms with a short "Copied" message.
- **REQ-BRF-07:** The exported header shall use the Brief's recipient name and title when given (completes REQ-CLG-23).

**Ramifications:**
- The writer is told to build the opening around the focus point and the student's reason, so the critic's Specificity score can reach 4/4 from the student's own words, not only the dossier.
- A student-entered firm fact can't be verified by the app. The link field and the "brief" source label make it clear it came from the student.

---

## 8. Phase 5: Contacts and meetings log, then thank-you letters

### 8.1 Contacts and meetings

- **REQ-CON-01:** The application shall keep a contacts list: name, title, firm, how we met, and optionally email and LinkedIn URL (validated as http/https before opening).
- **REQ-CON-02:** The application shall keep a meetings log per opportunity: date, type (career fair, info session, coffee chat, phone screen, interview round 1, round 2, site visit), the contacts present, discussion notes and follow-ups.
- **REQ-CON-03:** WHEN an opportunity moves to **Interviewing**, the application shall offer to log the interview.
- **REQ-CON-04:** The Letter Brief's personal connection (Phase 4) shall offer **Pick from my contacts**.
- **REQ-CON-05 (interview prep):** WHEN the student opens a meeting marked as an upcoming interview, the application shall show a one-page prep sheet: earlier notes with this firm, the people they'll meet, the dossier highlights and the Story Bank entries that best match the posting. Plain assembly, with an optional AI summary.

### 8.2 Thank-you letters

- **REQ-TY-01:** WHEN a meeting is logged, the application shall offer **Write a thank-you note** for each contact present, and remind the student that it's best sent within 24 hours.
- **REQ-TY-02:** A thank-you note shall be 100–200 words, address the contact by name, and refer to at least one specific point from the meeting notes. IF the notes are empty, THEN the application shall ask for one discussion point before drafting.
- **REQ-TY-03:** Thank-you notes shall use the same writer rules, banned phrases, Gate 1 and claim trace (adding a "notes" source), with a short review loop (one revision at most).
- **REQ-TY-04:** Thank-you notes shall offer Copy text, for pasting into email.

**Ramifications:**
- Meeting notes contain other people's names and words. They stay local, and are sent to the AI provider only when the student drafts a thank-you note or prep summary. The panel shall say so.
- This adds the first data about people other than the student: new tables (contacts, meetings) and a database migration.

---

## 9. Phase 6: Mock interviews

- **REQ-MOCK-01:** WHEN the student starts a mock interview for an opportunity, the application shall offer session types: Behavioral (from Story Bank themes), Technical (sub-discipline basics and resume claims) and Firm-specific (dossier and posting).
- **REQ-MOCK-02:** A session shall ask one question at a time, 5–8 questions in total, as a text conversation. The student types their answer.
- **REQ-MOCK-03:** After each answer, the application shall give feedback on structure (Situation, Task, Action, Result), specificity, length and honesty (matches the Story Bank and resume), and one concrete improvement using only the student's own facts.
- **REQ-MOCK-04:** The application shall never offer a "model answer" containing experience the student doesn't have. Example answers may only reshape the student's own Story Bank entries.
- **REQ-MOCK-05:** At the end, the application shall show a session summary (strongest and weakest answers, stories worth developing) and save it with the opportunity.
- **REQ-MOCK-06:** The application shall show an estimated cost before starting a session (multi-turn sessions cost more than a letter).

**Ramifications:** a new conversational screen, the largest UI piece in this plan. Voice practice is deferred (§11).

---

## 10. Open questions

1. **Phase 2:** Should accepting a master-resume suggestion change the app's saved resume text right away (as written in REQ-RES-04), or only collect the change for the student to apply in their own file and re-upload?
2. **Phase 2:** Should **Improve my resume** look at all saved opportunities, or let the student choose which (for example only Construction Management postings)?
3. **Phase 3:** Is "Interview questions it answers" worth asking for at entry time, or should the app infer the themes when interview prep starts?
4. **Phase 5:** Should thank-you notes go out by email from the app (needs an email connection), or only be copied? This draft assumes copy only.
5. **Phase 6:** Text only to start, as written, with voice practice later?

## 11. Deferred

- **Full tailored resume per application (Option C):** stored copies, formatting and export. Revisit if students want the app to hold their files.
- **Re-upload reminder** when the in-app resume text and the student's file may have drifted apart.
- **Voice mock interviews.**
- **Office-specific firm research** (parked in the letter doc).
