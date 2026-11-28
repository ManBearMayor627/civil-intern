// The Guide's five pass/fail gates for cover letters (docs/cover-letter-requirements.md §5.4,
// REQ-CLG-14–18a), as plain code: no AI, no cost, instant. Used live in the Workshop editor
// and, later, by the pre-release review loop. Keep free of Node/Electron imports.

import { KNOWN_SOFTWARE } from './types'

// --- Banned phrases (REQ-CLG-18 / 18a) -----------------------------------------------

export interface BannedPhrase {
  phrase: string
  /** What to do instead, shown next to the flag. */
  better: string
}

/** The Guide's list, plus a few common ones, each with a better alternative. Students can edit it. */
export const DEFAULT_BANNED_PHRASES: BannedPhrase[] = [
  // Short core phrases: matching is by substring, so "I'm thrilled to apply" is caught too.
  { phrase: 'thrilled to apply', better: 'Just say what you’re applying for: “I’m applying for the Summer 2027 … internship.”' },
  { phrase: 'excited to express my', better: 'Name the role and one specific reason you picked this firm.' },
  { phrase: 'passionate about', better: 'Show it instead: name the class, project or site visit that got you interested.' },
  { phrase: 'fast-paced environment', better: 'Describe the real pace, e.g. “weekly design deadlines”.' },
  { phrase: 'hit the ground running', better: 'Say what you can already do on day one, e.g. “draft in Civil 3D”.' },
  { phrase: 'synergy', better: 'Say who you’d work with and on what.' },
  { phrase: 'leverage my', better: 'Name the skill and where you used it.' },
  { phrase: 'unique skill set', better: 'Name the specific skill and one place you used it.' },
  { phrase: 'To Whom It May Concern', better: 'Address a person or the team: “Dear Structural Engineering Team,”.' },
  { phrase: 'great fit', better: 'Show the fit with one concrete example instead of claiming it.' },
  { phrase: 'ideal candidate', better: 'Let your project and work examples make the case.' },
  { phrase: 'industry leader', better: 'Name a specific project, office or practice area of theirs.' },
  { phrase: 'cutting-edge', better: 'Name the actual method or technology.' },
  { phrase: 'proven track record', better: 'Give one example with its result.' },
  { phrase: 'extensive experience', better: 'Describe the actual project or job; students aren’t expected to have extensive experience.' }
]

/** Lowercase, curly quotes made straight, whitespace collapsed: so "I’m" matches "I'm". */
const normalizePhrase = (s: string) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()

/** The banned phrases that appear in `text`. */
export function findBanned(text: string, banned: BannedPhrase[]): BannedPhrase[] {
  const hay = normalizePhrase(text)
  return banned.filter((b) => {
    const needle = normalizePhrase(b.phrase)
    return needle !== '' && hay.includes(needle)
  })
}

// --- Letter parts ------------------------------------------------------------------------

/**
 * The body: everything after the "Dear …," line and before the sign-off ("Sincerely," and
 * what follows). The Guide's word limits apply to the body only.
 */
export function letterBody(text: string): string {
  let body = text.replace(/\r\n?/g, '\n')
  body = body.replace(/^\s*Dear[^\n]*[,:][ \t]*\n/i, '')
  const signOff = /\n\s*(Sincerely|Best regards|Kind regards|Regards|Respectfully|Thank you|Best),?\s*\n[\s\S]*$/i
  body = body.replace(signOff, '')
  return body.trim()
}

export const countWords = (t: string): number => (t.trim() ? t.trim().split(/\s+/).length : 0)

/** Ideal and hard body length from the Guide (§5 Part A, Gate 2). */
export const BODY_WORDS = { idealMin: 250, idealMax: 350, min: 225, max: 380 }

// --- Gate 1: nothing invented (software, credentials, standards) -----------------------

const CREDENTIALS: { label: string; pattern: RegExp }[] = [
  { label: 'GPA', pattern: /\bGPA\b|grade point average/i },
  { label: 'PE license', pattern: /\bprofessional engineer(ing)? licen[cs]e|\bP\.E\.(?=\s|,|$)|\blicensed (professional )?engineer/i },
  { label: 'EIT certification', pattern: /\bE\.?I\.?T\.?\b|engineer[- ]in[- ]training/i },
  { label: 'FE exam', pattern: /\bFE exam\b|fundamentals of engineering/i },
  { label: 'OSHA certification', pattern: /\bOSHA[- ]?(10|30)\b/i },
  { label: 'LEED credential', pattern: /\bLEED\b/ },
  { label: "Dean's List", pattern: /dean'?s list/i }
]

/** Design codes and standards: naming one implies working knowledge, so it must be backed up. */
const STANDARDS: { label: string; pattern: RegExp }[] = [
  { label: 'AISC', pattern: /\bAISC\b/ },
  { label: 'ACI', pattern: /\bACI\b/ },
  { label: 'ASCE 7', pattern: /\bASCE[ -]?7\b/ },
  { label: 'AASHTO', pattern: /\bAASHTO\b/ },
  { label: 'NDS', pattern: /\bNDS\b/ },
  { label: 'ASTM', pattern: /\bASTM\b/ },
  { label: 'IBC', pattern: /\bIBC\b|International Building Code/ },
  { label: 'MUTCD', pattern: /\bMUTCD\b/ },
  { label: 'Highway Capacity Manual', pattern: /\bHCM\b|Highway Capacity Manual/ }
]

const compact = (s: string) => s.toLowerCase().replace(/[\s.\-_/]+/g, '')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Software names are proper nouns: case-sensitive, whole-word, so "excel at" or "Excellent" don't count. */
const namesSoftware = (text: string, name: string) =>
  new RegExp(`(^|[^A-Za-z0-9])${escapeRe(name)}(?![A-Za-z0-9])`).test(text)

/**
 * Software, credentials and standards named in `text` that the student's own material
 * (resume, and later the Experience Bank) never mentions. `alreadyPresent` counts as support
 * too (for example the snippet a suggestion replaces).
 */
export function unsupportedTerms(text: string, support: string, alreadyPresent = ''): string[] {
  const compactSupport = compact(`${support} ${alreadyPresent}`)
  const rawSupport = `${support}\n${alreadyPresent}`
  const found: string[] = []
  for (const name of KNOWN_SOFTWARE) {
    if (namesSoftware(text, name) && !compactSupport.includes(compact(name))) found.push(name)
  }
  for (const c of [...CREDENTIALS, ...STANDARDS]) {
    if (c.pattern.test(text) && !c.pattern.test(rawSupport)) found.push(c.label)
  }
  return found
}

// --- Skills on the resume (REQ-SKL-01–02) ---------------------------------------------

/**
 * Extra software names recognized when listing the resume's skills. Kept out of Gate 1's list
 * on purpose: a letter may say "I want to learn HCSS", which must not count as an invented skill.
 */
const EXTRA_SOFTWARE = [
  'QGIS',
  'RAM',
  'Rhino',
  'Grasshopper',
  'HCSS',
  'InfoWorks ICM',
  'SRH-2D',
  'Google Sheets',
  'SketchUp',
  'AutoTURN',
  'PowerPoint'
]

const FIELD_METHODS: { label: string; pattern: RegExp }[] = [
  { label: 'Total station surveying', pattern: /total[- ]station/i },
  { label: 'GPS / GNSS surveying', pattern: /\bG(PS|NSS)\b/ },
  { label: 'Drone surveying', pattern: /\b(drone|UAV|UAS)\b/i },
  { label: 'Slump testing', pattern: /\bslump\b/i },
  { label: 'Compaction / Proctor testing', pattern: /compaction|proctor/i },
  { label: 'Sieve analysis', pattern: /\bsieve\b/i },
  { label: 'Strain gauge testing', pattern: /strain[- ]gauge/i },
  { label: 'Concrete cylinder testing', pattern: /cylinder (test|break)|compressive strength test/i },
  { label: 'Atterberg limits', pattern: /atterberg/i }
]

export interface ResumeSkills {
  software: string[]
  standards: string[]
  methods: string[]
  credentials: string[]
}

/** The skills a resume lists, by kind. Plain matching against fixed lists: no AI, no cost. */
export function resumeSkills(resume: string): ResumeSkills {
  const credentialLabels = new Set(['PE license', 'EIT certification', 'FE exam', 'OSHA certification', 'LEED credential'])
  return {
    software: [...KNOWN_SOFTWARE, ...EXTRA_SOFTWARE].filter((name) => namesSoftware(resume, name)),
    standards: STANDARDS.filter((s) => s.pattern.test(resume)).map((s) => s.label),
    methods: FIELD_METHODS.filter((m) => m.pattern.test(resume)).map((m) => m.label),
    credentials: CREDENTIALS.filter((c) => credentialLabels.has(c.label) && c.pattern.test(resume)).map((c) => c.label)
  }
}

// --- Resume suggestions: nothing new (REQ-RES-07) -------------------------------------

/** Words that start a sentence or bullet: capitalized by grammar, not because they're names. */
const SENTENCE_START = /(^|[.!?:;•\-–—]\s+|\n\s*)$/

/**
 * Anything a change introduces that the resume doesn't contain: numbers (counts, money, percent,
 * years) and capitalized names (employers, projects, courses, places). Words that start a sentence
 * are skipped, since a rewritten bullet starts with a capitalized verb. The resume and the original
 * line both count as support.
 */
export function inventedDetails(change: string, resume: string): string[] {
  const support = resume.toLowerCase()
  const found: string[] = []
  for (const m of change.matchAll(/\$?\d[\d,.]*(?:\s?(?:%|k|K|M|million|billion))?/g)) {
    // Part of a name like "Civil 3D", "P6" or "SRH-2D", not a figure.
    const end = (m.index ?? 0) + m[0].length
    if (/[A-Za-z]/.test(change[end] ?? '') || /[A-Za-z-]/.test(change[(m.index ?? 0) - 1] ?? '')) continue
    const token = m[0].trim().replace(/[.,]$/, '')
    const digits = token.replace(/[^\d.]/g, '')
    if (!digits) continue
    // Money, percent and size figures must appear as written; plain numbers as whole numbers
    // (so the "3" of "3.3 GPA" doesn't count as support for "3 projects").
    const supported = /[$%kKM]|million|billion/.test(token)
      ? support.includes(token.toLowerCase())
      : new RegExp(`(?<![\\d.])${digits.replace(/\./g, '\\.')}(?!\\.?\\d|[a-z])`).test(support)
    if (!supported) found.push(token)
  }
  for (const m of change.matchAll(/[A-Z][A-Za-z&'’-]*/g)) {
    const before = change.slice(0, m.index)
    if (SENTENCE_START.test(before)) continue
    if (!support.includes(m[0].toLowerCase())) found.push(m[0])
  }
  return found
}

// --- Gate 4: resume copying -----------------------------------------------------------

const PARROT_RUN = 8
const tokens = (t: string) => t.toLowerCase().match(/[a-z0-9]+(?:['’][a-z]+)?/g) ?? []

/** Passages of 8+ consecutive words that also appear, in order, in the resume. */
export function copiedPassages(body: string, resume: string): string[] {
  const resumeWords = tokens(resume)
  if (resumeWords.length < PARROT_RUN) return []
  const shingles = new Set<string>()
  for (let i = 0; i + PARROT_RUN <= resumeWords.length; i++) shingles.add(resumeWords.slice(i, i + PARROT_RUN).join(' '))
  const cased = body.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)?/g) ?? []
  const words = cased.map((w) => w.toLowerCase())
  const runs: string[] = []
  let i = 0
  while (i + PARROT_RUN <= words.length) {
    if (!shingles.has(words.slice(i, i + PARROT_RUN).join(' '))) {
      i++
      continue
    }
    // Extend the match as far as it keeps overlapping the resume.
    let end = i + PARROT_RUN
    while (end < words.length && shingles.has(words.slice(end - PARROT_RUN + 1, end + 1).join(' '))) end++
    // An employer's official name ("City of New York Department of Urban Planning") isn't
    // copying. Longer Title Case runs (project titles, skill lists) still count.
    const run = cased.slice(i, end)
    if (!(run.length <= MAX_NAME_WORDS && isProperName(run))) runs.push(words.slice(i, end).join(' '))
    i = end
  }
  return runs
}

/** Longest run treated as an official name rather than copied text. */
const MAX_NAME_WORDS = 9

const NAME_JOINERS = new Set(['of', 'the', 'and', 'for', 'at', 'in', 'on', 'de'])

/** True when every word is capitalized, apart from joiners like "of" and "and". */
function isProperName(words: string[]): boolean {
  return words.every((w) => NAME_JOINERS.has(w.toLowerCase()) || /^[A-Z0-9]/.test(w))
}

// --- Gate 3: specificity -----------------------------------------------------------------

export interface FirmContext {
  companyName: string
  /** Office city, e.g. "New York, NY". */
  office: string | null
  /** Cited dossier project names. */
  projects: string[]
  /** Dossier specialties / practice areas. */
  specialties: string[]
}

const TECH_WORDS =
  /\b(project|lab|laboratory|capstone|senior design|design (?:course|class|team)|model(?:ed|led|ing)?|analysis|analy[sz]ed|calculations?|survey(?:ed|ing)?|competition|research|prototype|drawings?|plans?|report)\b/i

function mentions(body: string, phrase: string): boolean {
  const p = phrase.trim()
  if (p.length < 4) return false
  return new RegExp(`(^|[^A-Za-z0-9])${escapeRe(p)}(?![A-Za-z0-9])`, 'i').test(body)
}

/** What makes the letter about this firm: a project, practice area or the office, by name. */
export function firmReferences(body: string, firm: FirmContext): string[] {
  const refs = [
    ...firm.projects.filter((p) => mentions(body, p)),
    ...firm.specialties.filter((s) => mentions(body, s))
  ]
  const city = firm.office?.split(',')[0]?.trim()
  if (city && mentions(body, city)) refs.push(`${city} office`)
  return refs
}

/** A concrete technical artifact: project-type words plus a tool or method the resume backs up. */
function hasTechnicalArtifact(body: string, resume: string): boolean {
  if (!TECH_WORDS.test(body)) return false
  const tools = KNOWN_SOFTWARE.filter((name) => namesSoftware(body, name) &&compact(resume).includes(compact(name)))
  const standards = STANDARDS.filter((s) => s.pattern.test(body) && s.pattern.test(resume))
  return tools.length > 0 || standards.length > 0 || /\b(lab|capstone|senior design|course project|competition)\b/i.test(body)
}

// --- All five gates -----------------------------------------------------------------------

export type GateId = 'invented' | 'length' | 'specific' | 'copied' | 'banned'

export interface GateResult {
  id: GateId
  label: string
  ok: boolean
  /** One line: what was found, or why it passed. */
  detail: string
  /** Flagged items (terms, passages or phrases) for highlighting. */
  items: { text: string; note?: string }[]
}

export interface QualityInput {
  letter: string
  resume: string
  firm: FirmContext
  banned: BannedPhrase[]
}

export function checkLetter({ letter, resume, firm, banned }: QualityInput): GateResult[] {
  const body = letterBody(letter)
  const n = countWords(body)

  const invented = unsupportedTerms(letter, resume)
  const copied = copiedPassages(body, resume)
  const refs = firmReferences(body, firm)
  const artifact = hasTechnicalArtifact(body, resume)
  const bannedFound = findBanned(letter, banned)

  const lengthOk = n >= BODY_WORDS.min && n <= BODY_WORDS.max
  const ideal = n >= BODY_WORDS.idealMin && n <= BODY_WORDS.idealMax
  return [
    {
      id: 'invented',
      label: 'Nothing invented',
      ok: invented.length === 0,
      detail: invented.length
        ? `Not in your resume: ${invented.join(', ')}. Remove unless you can back it up.`
        : 'Every tool, credential and standard named is in your resume.',
      items: invented.map((t) => ({ text: t }))
    },
    {
      id: 'length',
      label: 'Length',
      ok: lengthOk,
      detail: `${n} words in the body (target ${BODY_WORDS.idealMin}–${BODY_WORDS.idealMax}).${
        lengthOk ? (ideal ? '' : ' Within limits, but outside the ideal range.') : n < BODY_WORDS.min ? ' Too short.' : ' Too long: recruiters skim in under 20 seconds.'
      }`,
      items: []
    },
    {
      id: 'specific',
      label: 'Specific to this firm and to you',
      ok: refs.length > 0 && artifact,
      detail: [
        refs.length ? `Mentions ${refs.slice(0, 3).join(', ')}.` : `Doesn’t name any ${firm.companyName} project, practice area or office.`,
        artifact ? 'Describes a concrete project of yours.' : 'Add one concrete project or lab of yours, with the tools you used.'
      ].join(' '),
      items: []
    },
    {
      id: 'copied',
      label: 'Not copied from your resume',
      ok: copied.length === 0,
      detail: copied.length
        ? `${copied.length} passage${copied.length === 1 ? '' : 's'} repeat${copied.length === 1 ? 's' : ''} your resume word for word. Explain why it matters instead.`
        : 'No resume bullet points repeated word for word.',
      items: copied.map((c) => ({ text: c }))
    },
    {
      id: 'banned',
      label: 'No banned phrases',
      ok: bannedFound.length === 0,
      detail: bannedFound.length
        ? `Found: ${bannedFound.map((b) => `“${b.phrase}”`).join(', ')}.`
        : 'None of your banned phrases appear.',
      items: bannedFound.map((b) => ({ text: b.phrase, note: b.better }))
    }
  ]
}
