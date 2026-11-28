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

/** The leading number of a GPA as typed ("3.4 (major 3.6)" -> 3.4), or null. */
export function gpaValue(gpa: string): number | null {
  const m = /\d(?:\.\d+)?/.exec(gpa)
  const v = m ? Number(m[0]) : NaN
  return Number.isFinite(v) && v >= 0 && v <= 4.5 ? v : null
}

/** REQ-CLG-11: the GPA may appear only when the student opted in and it is 3.0 or higher. */
export function gpaAllowed(d: LetterDetails): boolean {
  const v = gpaValue(d.gpa)
  return d.mentionGpa && v !== null && v >= 3
}

// --- Readiness (REQ-CLG-06 / 07) ------------------------------------------------------

export interface ReadinessItem {
  /** Field label as shown in the Profile. */
  field: string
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
  if (!p.fullName.trim()) missing.push({ field: 'Full name' })
  if (!p.email.trim()) missing.push({ field: 'Email' })
  if (!p.university.trim()) missing.push({ field: 'University' })
  if (!d.major.trim()) missing.push({ field: 'Major' })
  if (!d.standing) missing.push({ field: 'Academic standing' })
  if (!d.availableFrom || !d.availableTo) missing.push({ field: 'Availability dates' })

  if (!p.phone.trim()) suggested.push({ field: 'Phone', effect: 'the letter header' })
  if (!d.homeLocation.trim()) suggested.push({ field: 'Home city and state', effect: 'the letter header' })
  if (!d.graduationMonth || !p.graduationYear.trim()) {
    suggested.push({ field: 'Graduation month and year', effect: 'the opening paragraph' })
  }
  if (!d.relocation) suggested.push({ field: 'Willing to relocate', effect: 'the closing paragraph' })
  return { missing, suggested }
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
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`
}
