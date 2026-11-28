// Cover letter details about the student (docs/cover-letter-requirements.md §3.1) and the
// readiness check run before drafting (REQ-CLG-06/07). Shared by Main and Renderer, so keep
// this file free of Node/Electron imports.

export const ACADEMIC_STANDINGS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate student'] as const
export type AcademicStanding = (typeof ACADEMIC_STANDINGS)[number]

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
] as const

export const RELOCATION_OPTIONS = ['Yes, anywhere', 'Within my region', 'No, local only'] as const
export type Relocation = (typeof RELOCATION_OPTIONS)[number]

export type YesNo = 'Yes' | 'No' | ''

/** Facts about the student used only for cover letters. Empty string = not answered. */
export interface LetterDetails {
  /** e.g. "Columbus, OH". Header; can support the hook. */
  homeLocation: string
  /** e.g. "Civil Engineering". */
  major: string
  /** Standing during the internship summer. */
  standing: AcademicStanding | ''
  /** Expected graduation month (the year is the Profile's graduation year). */
  graduationMonth: (typeof MONTHS)[number] | ''
  /** As the student writes it, e.g. "3.4" or "3.4 (major 3.6)". */
  gpa: string
  /** Mention the GPA in letters (only applied when it is 3.0 or higher). */
  mentionGpa: boolean
  /** Full-time availability, ISO dates (YYYY-MM-DD). */
  availableFrom: string
  availableTo: string
  relocation: Relocation | ''
  driversLicense: YesNo
  fieldwork: YesNo
  /** Name to sign with, if different from the full name, e.g. "Alex Rivera". */
  signoffName: string
}

export const EMPTY_LETTER_DETAILS: LetterDetails = {
  homeLocation: '',
  major: 'Civil Engineering',
  standing: '',
  graduationMonth: '',
  gpa: '',
  mentionGpa: false,
  availableFrom: '',
  availableTo: '',
  relocation: '',
  driversLicense: '',
  fieldwork: '',
  signoffName: ''
}

/**
 * Every GPA figure in the text as typed ("3.4 (major 3.6)" -> [3.4, 3.6]), or null when any
 * number isn't a plausible GPA (a single digit before the point, 0 to 4.5). So a typo like
 * "35" is rejected rather than read as 3.
 */
export function gpaValues(gpa: string): number[] | null {
  const numbers = gpa.match(/\d+(?:\.\d+)?/g)
  if (!numbers) return null
  const values = numbers.map(Number)
  return numbers.every((n) => /^\d(?:\.\d{1,2})?$/.test(n)) && values.every((v) => v <= 4.5) ? values : null
}

/** The first GPA figure, or null if the text isn't a valid GPA. */
export function gpaValue(gpa: string): number | null {
  return gpaValues(gpa)?.[0] ?? null
}

/**
 * REQ-CLG-11: the GPA may appear only when the student opted in and every figure they gave is
 * 3.0 or higher (so "major 3.6, overall 2.8" stays out of the letter).
 */
export function gpaAllowed(d: LetterDetails): boolean {
  const values = gpaValues(d.gpa)
  return d.mentionGpa && values !== null && values.every((v) => v >= 3)
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isValidIsoDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return y >= 1900 && date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

// --- Readiness (REQ-CLG-06 / 07) ------------------------------------------------------

export interface ReadinessItem {
  /** Field label as shown in the Profile. */
  field: string
  /** The Profile card the field is in. */
  section: 'About you' | 'Cover letter details'
  /** Which part of the letter suffers without it (Recommended items only). */
  effect?: string
}

export interface LetterReadiness {
  /** Missing Required fields: drafting is blocked until these are filled in. */
  missing: ReadinessItem[]
  /** Missing Recommended fields: drafting runs, but the letter is weaker. */
  suggested: ReadinessItem[]
}

/** The profile fields the readiness check looks at. */
export interface ReadinessInput {
  fullName: string
  email: string
  phone: string
  university: string
  graduationYear: string
  letterDetails: LetterDetails
}

export function letterReadiness(p: ReadinessInput): LetterReadiness {
  const d = p.letterDetails
  const missing: ReadinessItem[] = []
  const suggested: ReadinessItem[] = []
  const about = 'About you' as const
  const letter = 'Cover letter details' as const
  if (!p.fullName.trim()) missing.push({ field: 'Full name', section: about })
  if (!p.email.trim()) missing.push({ field: 'Email', section: about })
  if (!p.university.trim()) missing.push({ field: 'University', section: about })
  if (!d.major.trim()) missing.push({ field: 'Major', section: letter })
  if (!d.standing) missing.push({ field: 'Academic standing', section: letter })
  if (!isValidIsoDate(d.availableFrom) || !isValidIsoDate(d.availableTo)) {
    missing.push({ field: 'Availability dates', section: letter })
  } else if (d.availableFrom > d.availableTo) {
    missing.push({ field: 'Availability dates (the end date is before the start date)', section: letter })
  }

  if (!p.phone.trim()) suggested.push({ field: 'Phone', section: about, effect: 'the letter header' })
  if (!d.homeLocation.trim()) suggested.push({ field: 'Home city and state', section: letter, effect: 'the letter header' })
  if (!d.graduationMonth || !p.graduationYear.trim()) {
    suggested.push({ field: 'Graduation month and year', section: letter, effect: 'the opening paragraph' })
  }
  if (!d.relocation) suggested.push({ field: 'Willing to relocate', section: letter, effect: 'the closing paragraph' })
  return { missing, suggested }
}

/** "Email (About you), Academic standing (Cover letter details)" for messages. */
export function describeItems(items: ReadinessItem[]): string {
  return items.map((i) => `${i.field} (${i.section})`).join(', ')
}

// --- Salutation (REQ-CLG-10) ------------------------------------------------------------

const TEAM_NAMES: Record<string, string> = {
  Structural: 'Structural Engineering Team',
  Geotechnical: 'Geotechnical Engineering Team',
  'Transportation & Traffic': 'Transportation Engineering Team',
  'Water Resources & Environmental': 'Water Resources Team',
  'Construction Management': 'Construction Management Team',
  'Land Development / Site Civil': 'Land Development Team',
  'Surveying & Geomatics': 'Survey Team'
}

/** Who a letter is addressed to when no person is named: the team for the role's field. */
export function teamName(subDiscipline: string | null): string {
  return (subDiscipline && TEAM_NAMES[subDiscipline]) || 'Engineering Recruiting Team'
}

/** "May 26, 2027" from an ISO date, or the input unchanged if it isn't one. */
export function formatLetterDate(iso: string): string {
  if (!isValidIsoDate(iso)) return iso
  const [y, mo, d] = iso.split('-').map(Number)
  return `${MONTHS[mo - 1]} ${d}, ${y}`
}
