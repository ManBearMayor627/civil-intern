# CivilIntern: Cover Letter Generation Requirements (Draft for Discussion)

**Status:** Agreed for build, November 27, 2026 (all open questions decided or parked). Build steps 1–3 of §8 done and code-reviewed, November 28, 2026; steps 4–5 not started. Extends `SPEC.md` §3.5 (REQ-CL-01–07). New requirements use the `REQ-CLG-` prefix and the same EARS notation as `SPEC.md`.
**Source:** `cover_model/cover_letter_guidelines_rubric.md` (the "Guide"), which defines what a good internship cover letter looks like: five components with word budgets, a voice guide, banned phrases, five pass/fail gates and a 1–4 scoring rubric.

---

## 1. Goal

Generate internship cover letters that meet the Guide's bar on the first try: a specific reason for this firm, one concrete technical project, past work translated into engineering value, clear logistics, 250–350 words, in a plain student voice, with nothing invented.

The Guide's key insight: a great letter needs **more input than a resume**. A resume lists what a student did; the letter needs *why it matters to this team*. That takes three kinds of data the app does not capture yet:

1. **An Experience Bank:** projects, labs, capstones, clubs and jobs stored as *Problem → What I did → Result*, with tools.
2. **Logistics:** availability dates, graduation month, relocation, driver's license, fieldwork readiness.
3. **A per-application Letter Brief:** who to address, any personal connection, and the student's own reason for this firm.

Not every field will have data. Each field below is marked:

- **Required:** generation is blocked until it is filled in (kept to a minimum).
- **Recommended:** generation runs, but the app warns that the letter will be weaker without it, and says which section suffers.
- **Optional:** used when present, otherwise skipped silently.

---

## 2. What the app does today (gap analysis)

*Updated November 28, 2026, after build steps 1–3 (§8). "Step" refers to the build order in §8.*

| Guide item | Today | Gap |
|---|---|---|
| **Input 1: Job description** (role, requirements, software, office) | ✅ Posting text, extracted requirements (required / preferred), role, company, city | None. Office location is the posting's city. |
| **Input 2: Base resume** (education, GPA, work, skills) | ✅ Master Resume text; major, academic standing and GPA stored in Letter details; GPA mentioned only when allowed and 3.0+ (step 1) | None. |
| **Input 3: Extended Experience Bank** | ❌ | **Step 4.** Drafts still work from resume bullets; the copy check (Gate 4) and the writer's rules keep them from parroting. |
| **Input 4: Company and office context** | ✅ Firm Dossier: overview, specialties, software, cited projects | Firm-wide, not office-specific; no recent news (office research parked). |
| **Input 5: Human hook** (career fair, referral, city ties) | ❌ | **Step 5** (Letter Brief). |
| **Input 6: Logistics** (dates, graduation month, relocation, license, fieldwork) | ✅ Letter details in the Profile, with a readiness check before drafting (step 1) | None. |
| **Component 1: Header and salutation** | ✅ Export header with the student's city and state; drafts open "Dear [Sub-discipline] Team," (step 1) | A named recipient needs the Letter Brief (step 5). |
| **Components 2–5:** Hook, Technical Proof, Applied Context, Logistics and Close, with word budgets | ✅ Four-part structure with word budgets in the draft prompt (step 1) | None. |
| **Voice guide and banned phrases** | ✅ Voice rules in the prompt, plus rules against parenthetical asides and filler sentences; editable banned-phrase list in Settings (step 2) | None. |
| **Gate 1: No invented credentials** | ✅ Software, credentials and design standards checked against the resume (step 2) | None. |
| **Gate 2: Word count 225–380** | ✅ Live count and check in the Workshop (step 2) | None. |
| **Gate 3: Mandatory specificity** | ✅ Checks for a firm project, practice area or office, and a concrete project of the student's (step 2) | None. |
| **Gate 4: No resume parroting** | ✅ Flags runs of 8+ words copied from the resume; employer names up to 9 words are allowed (step 2) | None. |
| **Gate 5: No banned phrases** | ✅ Live check with the better alternative for each (step 2) | None. |
| **Rubric (4 criteria, 1–4, aim for ≥3 each and ≥13/16)** | ✅ Scorecard from an independent hiring-manager critic, with quoted sentences and fixes; Rescore after editing; suggestions grouped by criterion (step 3) | None. |
| **Regenerate or revise on failure** | ✅ Pre-release review loop: gates, claim trace and critic, up to 2 revision rounds (step 3) | None. |
| **Copy text** (REQ-CLG-24) | ❌ | Not in any build step yet. Small; could go with step 5. |

---

## 3. Data requirements

### 3.1 Profile: student facts (entered once)

Captured in a new **Letter details** section on the Profile page. Fields already in the app are marked *(existing)*.

| Field | Tier | Used in | Notes |
|---|---|---|---|
| Full name *(existing)* | Required | Header, sign-off | |
| Email *(existing)* | Required | Header | |
| Phone *(existing)* | Recommended | Header | |
| Home city and state | Recommended | Header; can support the hook ("grew up in…") | e.g. "Columbus, OH" |
| University *(existing)* | Required | Opening Hook | |
| Major | Required | Opening Hook | Default "Civil Engineering"; editable (e.g. Civil and Environmental). |
| Academic standing | Required | Opening Hook | Freshman, Sophomore, Junior, Senior, Graduate, as of the internship summer. |
| Expected graduation (month and year) | Recommended | Opening Hook / Close | Replaces graduation year alone. |
| GPA | Optional | Technical Proof | Cumulative and/or major GPA. Mentioned only if ≥ 3.0 **and** "Mention my GPA" is on. Must also appear in the resume (Gate 1). |
| Availability: start and end dates | **Required** | Logistics and Close | e.g. May 26 – Aug 15, 2027. The Guide makes exact dates mandatory. |
| Willing to relocate / work in other offices | Recommended | Logistics and Close | Yes / No / Within region. |
| Driver's license and own transportation | Optional | Logistics and Close | Mentioned when the posting asks for it or says "site visits". |
| Comfortable with fieldwork and site visits | Optional | Logistics and Close | Mentioned for field-heavy roles (Geotech, CM, Survey). |
| Work authorization | Optional | Logistics and Close | Mentioned only when the posting raises it. |
| Preferred sign-off name | Optional | Sign-off | e.g. "Alex Rivera" instead of "Alexander Rivera". |

### 3.2 Experience Bank (new; the heart of the upgrade)

A list of the student's experiences, each a structured story. One page, reachable from Profile. Students can add entries by hand, or have the app **pre-fill entries from the resume**. Pre-fill extracts only what the resume says; the student checks and expands each entry. The AI never adds facts.

| Field | Tier | Notes |
|---|---|---|
| Title | Required | e.g. "Braced-frame design lab (CE 3110)" |
| Type | Required | Course project, Lab, Capstone / senior design, Research, Club / competition (Steel Bridge, Concrete Canoe, ASCE, EWB), Internship, Job (any field, including non-engineering), Volunteer, Personal project |
| When | Recommended | Term or dates |
| Problem / context | Optional | One or two sentences: what needed solving. |
| What I did | **Required** | The student's own contribution, in their words. |
| Result / what I learned | Optional | Outcome, deliverable, or lesson ("revised connection details when lateral loads exceeded assumptions"). Pre-filled when the resume states a meaningful result or impact. *(Decided: optional.)* |
| Tools and methods | Recommended | Software, codes and standards, test methods (SAP2000, ACI 318, Proctor test). **The only source for tools and standards in a letter besides the resume.** |
| Traits shown | Optional | Tags for Applied Context: Teamwork, Safety, Constructability, Code / regulatory awareness, Reliability, Self-taught a tool, Handled ambiguity, Leadership, Client contact. |
| Sub-disciplines | Optional | Tags (Structural, Geotech…) to match postings. |

**Minimum for a good letter:** at least **one technical entry** (course project, lab, capstone, research or club) for Technical Proof, and ideally **one work entry** for Applied Context. With no work entry, Applied Context draws on a club or team experience instead.

### 3.3 Letter Brief (new; one per application)

The Brief is a sticky note for one application. The Profile and Experience Bank describe the *student*; the Brief holds what only the student knows about *this firm*: who to address, why they picked it, and any personal connection. It is a short panel in the Cover Letter Workshop, filled in before **Generate**. Everything here is optional, but "Why this firm" and "Personal connection" are what turn a 3/4 letter into a 4/4.

| Field | Tier | Used in | Notes |
|---|---|---|---|
| Recipient name and title | Recommended | Header, salutation | If blank: the team name, e.g. "Dear Structural Engineering Team". Never "To Whom It May Concern". |
| Office (city, state) | Required | Header, Hook, Close | Pre-filled from the posting; editable. |
| Why this firm (student's own words) | Recommended | Opening Hook | e.g. "Saw their pedestrian bridge talk at the ASCE meeting". If blank, the app picks a cited dossier project and says so. |
| Personal connection (hook) | Optional | Opening Hook | Career fair contact, alumni or referral name, family ties to the city. |
| Experiences to feature | Recommended | Technical Proof, Applied Context | The app **suggests** the best one or two Experience Bank entries for this posting; the student can swap them. |
| Firm project to mention | Optional | Opening Hook | Choose from the dossier's cited projects. |
| Anything to avoid or emphasize | Optional | All | Free text, e.g. "don't mention my retail job". |

### 3.4 Firm and posting context (existing; small additions)

| Field | Tier | Notes |
|---|---|---|
| Job description and extracted requirements | Required (one of the two) | Existing. |
| Firm Dossier with cited projects | Recommended | Existing. Without it, Firm Specificity relies on the Brief or the posting. |
| Office-specific detail | Optional | Future: dossier research focused on the target office ("projects out of the Boston office"). |

---

## 4. Letter structure the generator must produce

Taken from the Guide §3. The body is everything between the salutation and the sign-off.

| # | Component | Words | Must contain | Sources |
|---|---|---|---|---|
| 1 | Header and salutation | 3–5 lines | Student name, city/state, phone, email, date; recipient name or team, company, office city; "Dear [Name / Team]," | Profile, Brief. The **app** adds the header at export; the draft starts at the salutation. |
| 2 | Opening Hook | 40–60 | Exact internship title, standing, major, school, ≥1 specific reason (project, practice area, referral) | Profile, posting, Brief, dossier |
| 3 | Technical Proof | 75–100 | One concrete project, lab or deliverable tied to posting keywords; actual tools and methods; what was learned or produced | Experience Bank (technical entry), resume |
| 4 | Applied Context | 75–100 | Past work (including non-engineering) translated into engineering value: constructability, code awareness, safety, teamwork, reliability. No resume bullets copied. | Experience Bank (work entry, traits), resume |
| 5 | Logistics and Close | 35–50 | Full-time availability dates, readiness for this office / fieldwork, thank-you, "Sincerely," and name | Profile logistics, Brief office |

---

## 5. Requirements

### 5.1 Capturing the inputs
- **REQ-CLG-01:** The CivilIntern application shall provide a Letter details section in the Profile that captures the student-fact fields in §3.1, marking each as Required, Recommended or Optional.
- **REQ-CLG-02:** The CivilIntern application shall provide an Experience Bank where the student can add, edit, reorder and delete entries with the fields in §3.2.
- **REQ-CLG-03:** WHEN the student chooses **Fill from my resume**, the CivilIntern application shall propose Experience Bank entries extracted from the Master Resume only, validated against a Zod schema, and add an entry only after the student confirms it.
- **REQ-CLG-04:** The CivilIntern application shall provide a Letter Brief per opportunity in the Cover Letter Workshop with the fields in §3.3, pre-filling the office from the opportunity. The Brief shall be a collapsible "Before we write" panel above the editor: open while the letter is empty, folded away after the first draft, and one click to reopen before regenerating. *(Decided.)*
- **REQ-CLG-05:** WHEN the student opens a Letter Brief, the CivilIntern application shall suggest the one or two Experience Bank entries that best match the posting's requirements and sub-discipline, and let the student change the choice.

### 5.2 Readiness check before generating
- **REQ-CLG-06:** WHEN the student clicks **Generate Rough First Draft**, the CivilIntern application shall check the Required fields and, IF any is missing, block generation and list each missing field with a link to where it is entered.
- **REQ-CLG-07:** WHEN Recommended fields are missing, the CivilIntern application shall show a short "Your letter will be stronger with…" list naming the affected section (for example "No work experience entry: Applied Context will draw on a club instead") and let the student generate anyway.

### 5.3 Drafting
- **REQ-CLG-08:** The draft prompt shall specify the four body components of §4 in order, with their word budgets, and a total body length of 250–350 words.
- **REQ-CLG-09:** The draft prompt shall include the Guide's voice rules (plain, direct, active sentences in a capable 20-year-old student's voice; no inflated seniority; few em dashes and no exclamation points) and the banned-phrase list.
- **REQ-CLG-10:** The draft shall open with "Dear [recipient name]," when one is given, otherwise "Dear [sub-discipline or role] Team," and shall never use "To Whom It May Concern".
- **REQ-CLG-11:** The draft shall mention the GPA only WHERE the student has enabled "Mention my GPA", the GPA is 3.0 or higher, and the resume states it.
- **REQ-CLG-12:** Tools, software, codes and standards in a draft shall come only from the resume or the Experience Bank. IF the posting asks for a tool the student lacks, THEN the draft shall not claim it, and may express interest in learning it.
- **REQ-CLG-13:** Facts about the firm shall come only from the posting, the Firm Dossier or the Letter Brief.

### 5.4 Automatic quality gates (Guide §5 Part A)
Run on every draft and on the letter after suggestions are accepted. Deterministic checks, no AI, except where noted.

- **REQ-CLG-14 (Gate 1, invented credentials):** IF a draft names software, a credential, a GPA or a design standard (AISC, ACI, ASCE 7, AASHTO, NDS, ASTM, OSHA…) not present in the resume or Experience Bank, THEN the application shall flag it. *Extends the existing claim check with standards and the Experience Bank.*
- **REQ-CLG-15 (Gate 2, length):** IF the body word count is outside 225–380, THEN the application shall flag it, and shall show the live count against the 250–350 target in the editor.
- **REQ-CLG-16 (Gate 3, specificity):** IF the body names no firm project, practice area, office or referral from the posting, dossier or Brief, or names no Experience Bank or resume project, THEN the application shall flag it.
- **REQ-CLG-17 (Gate 4, resume parroting):** IF the body repeats a run of 8 or more consecutive words from the resume, THEN the application shall flag the passage.
- **REQ-CLG-18 (Gate 5, banned phrases):** IF the body contains a banned phrase, THEN the application shall flag and highlight it.
- **REQ-CLG-18a (editable list):** The application shall ship a starter banned-phrase list (the Guide's list, with a short example of a better alternative for each) that the student can add to, edit and reset in Settings. *(Decided.)*

### 5.4a Pre-release review loop (before the student sees a draft)
A first draft is never shown raw. It is checked, critiqued and revised inside the app, and released only after the review. This works with a single AI provider.

- **REQ-CLG-19 (claim trace):** After drafting, the application shall ask the analysis model to list every factual claim in the letter, each with the source that supports it (resume, Experience Bank entry, dossier, posting or Brief), validated against a Zod schema. Claims with no source shall count as a failed check.
- **REQ-CLG-19a (independent critic):** The application shall score the draft with a critic call that (a) uses the **analysis** model, which differs from the writing model wherever the provider offers more than one; (b) starts a **fresh conversation** containing only the letter, the Guide's rubric and the source facts, never the writer's instructions; (c) takes the role of a hiring manager skimming internship letters in 20 seconds; and (d) for every score below 4, **quotes the exact sentence** responsible and gives one concrete fix.
- **REQ-CLG-19b (revise):** IF any gate fails, any claim is unsourced, any criterion scores below 3, the total is below 13/16, or the critic quotes a sentence with a fix for any criterion below 4 (for example a clumsy or filler sentence; *decided*), THEN the application shall send the writer one revision request containing only those specific problems and fixes, and re-run the gates, claim trace and critic on the result.
- **REQ-CLG-19c (limits):** The loop shall run at most **2 revision rounds**. The application shall release the highest-scoring version that passes Gates 1 and 4 and has no unsourced claims. IF no version passes those, THEN it shall release the best version with the failing passages highlighted and a clear warning.
- **REQ-CLG-19d (progress and transparency):** WHILE the loop runs, the Workshop shall show its stages (Drafting, Checking, Revising, Done) like the discovery progress list, and on release shall show "Reviewed and revised N times" with the final scorecard.
- **REQ-CLG-19e (cost):** The loop adds about 3–6 calls per letter (≈30–60 s, well under $0.05 with the default models). The scoring, trace and critic calls use the analysis model; only drafting and revising use the writing model.

### 5.5 Scorecard (Guide §5 Part B)
- **REQ-CLG-20:** WHEN a draft is released by the review loop, or the student clicks **Rescore** after editing, the application shall score the letter 1–4 on the Guide's four criteria (Company and Role Specificity, Technical and Practical Proof, Voice and Authenticity, Structure and Conciseness) with a one-line reason each, validated against a Zod schema, using the analysis model.
- **REQ-CLG-20a (Rescore):** The Workshop shall offer **Rescore** once the student has edited the released draft. Rescore re-runs the five gates, the claim trace and the critic on the student's current text, and updates the scorecard. It never rewrites the letter; changing the text stays the student's job (or Review & Tailor's suggestions, which the student accepts one at a time). *(Decided.)*
- **REQ-CLG-21:** The Workshop shall show the scorecard (from the first release after the internal review onward) with the gate results, mark any criterion below 3 and a total below 13/16, and link each weak criterion to the suggestions that address it.
- **REQ-CLG-22:** Review suggestions shall be grouped by the four rubric criteria instead of today's categories: Firm-Specific → Company and Role Specificity; Technical Fit → Technical and Practical Proof; Tone → Voice and Authenticity; Clarity → Structure and Conciseness.

### 5.6 One letter per application, editing and export *(Decided)*
- **REQ-CLG-22a:** Each application shall have exactly **one** cover letter. The AI draft is a reviewed starting point for the student to finish by hand; there are no saved versions. Regenerating replaces the text after a confirmation (as today).
- **REQ-CLG-22b:** The student shall be able to edit the letter freely in the editor, with autosave (existing REQ-CL-06).
- **REQ-CLG-24:** The Workshop shall provide **Copy text**, which copies the full letter (salutation to signature) to the clipboard as plain text and confirms with a short "Copied" message, for pasting into online application forms.
- **REQ-CLG-25:** The Workshop shall keep **Download .docx** and **Download .pdf** (existing REQ-CL-07), using the header in REQ-CLG-23.
- **REQ-CLG-23:** The exported header shall include the student's city and state, and the recipient's name and title (or team), company and office city from the Letter Brief, instead of the fixed "Hiring Manager".

---

## 6. Generation pipeline

```
Profile (facts, logistics)  ┐
Experience Bank             ├─► 1. Readiness check ─► 2. Pick evidence ─► 3. Draft (writing model)
Letter Brief                │      (block on Required,     (best 1–2 bank        5 components,
Posting + requirements      │       warn on Recommended)    entries for posting)  word budgets, voice
Firm Dossier                ┘                                                        │
                                                                                     ▼
     ┌──────────────── pre-release review loop (max 2 revisions) ──────────────────────┐
     │ 4. Gates 1–5 (plain code) → 5. Claim trace (analysis) → 6. Critic score (analysis,│
     │    fresh conversation, hiring-manager role, quotes weak sentences)                │
     │    any failure, unsourced claim, criterion < 3 or total < 13 → writer revises     │
     └───────────────────────────────────────────────────────────────────────────────────┘
                                                                                     ▼
                     7. Release best version + scorecard ("Reviewed and revised once · 14/16")
                                                                                     ▼
                     8. Student edits; Review & Tailor suggestions grouped by rubric criterion
```

---

## 7. Open questions for discussion

1. ~~Experience Bank effort.~~ **Decided:** only "What I did" is required; Result is optional and pre-filled when the resume states a meaningful result.
2. ~~Where the Brief lives.~~ **Decided:** a collapsible "Before we write" panel above the editor (REQ-CLG-04).
3. ~~Banned-phrase list.~~ **Decided:** ships with the Guide's phrases plus better-alternative examples; editable by the student.
4. ~~Revision loop.~~ **Decided:** a full pre-release review loop (§5.4a), at most 2 revision rounds.
5. ~~Scorecard visibility.~~ **Decided:** shown once the internal review releases the draft; the student edits by hand and clicks Rescore to update it (REQ-CLG-20a).
6. ~~Versions?~~ **Decided:** one letter per application; copy, download and manual editing instead of versions (§5.6).
7. ~~Office-specific research.~~ **Parked for later:** a "projects out of this office" dossier pass would sharpen the hook, but costs an extra web search per application; the Letter Brief's "Why this firm?" covers most of the need for now.
8. ~~Gold-standard example.~~ **Decided:** use its structure as guidance, never its wording.

---

## 8. Suggested build order

*Steps 4 and 5 and Copy text are now planned in `docs/phase-2-requirements.md`, expanded and in a new order (Phases 3 and 4 there).*

| Step | What | Requirements | Status |
|---|---|---|---|
| 1 | **Profile Letter details plus logistics.** Small, and immediately fixes the header, salutation and closing paragraph. | REQ-CLG-01, 06, 07, 11, 23 | ✅ Done, November 28, 2026 |
| 2 | **Prompt rewrite to the five-component structure, plus the five gates and editable banned phrases.** Biggest quality jump for the effort. | REQ-CLG-08–10, 12–18a | ✅ Done, November 28, 2026 |
| 3 | **Pre-release review loop, scorecard and rubric categories.** | REQ-CLG-19–22 | ✅ Done, November 28, 2026 |
| 4 | **Experience Bank with resume pre-fill.** The largest piece; unlocks 4/4 letters. | REQ-CLG-02, 03, 05 | Moved to `docs/phase-2-requirements.md` Phase 3 (Experience and Story Bank) |
| 5 | **Letter Brief.** | REQ-CLG-04 | Moved to `docs/phase-2-requirements.md` Phase 4 |
| — | **Copy text** button (not yet assigned to a step). | REQ-CLG-24 | Moved to `docs/phase-2-requirements.md` Phase 4 (REQ-BRF-06) |

### Decisions made during the build (November 28, 2026)

- **Revising 3/4 scores (REQ-CLG-19b):** the loop also revises when the critic quotes a sentence with a fix for any criterion below 4, not only below 3, so clumsy or filler sentences are fixed before release.
- **Closing thank-you:** a brief thank-you is expected and is not filler; the critic and Review & Tailor never suggest cutting it.
- **Academic standing wording:** the writer is given one plain phrase ("rising senior") instead of explaining standing as of the internship summer.
- **Review suggestions** pass the same checks as the letter (nothing invented, no new resume wording, no banned phrases), and are dropped otherwise.
- **Design standards in suggestions** (AASHTO, ACI…) are dropped when the resume doesn't list them, per REQ-CLG-12 and 14.

**Tested live:** a full draft for the Skanska USA mock opportunity ran 2 revision rounds and released at 5/5 gates and 16/16, with all 15 claims sourced.
