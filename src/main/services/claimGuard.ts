/**
 * A deterministic backstop for REQ-CL-04. The prompts already forbid invented credentials;
 * this catches the common ones anyway: software, licenses, certifications and GPA that
 * appear in AI-written text but not in the Master Resume.
 */
import { KNOWN_SOFTWARE } from '@shared/types'

const CREDENTIALS: { label: string; pattern: RegExp }[] = [
  { label: 'GPA', pattern: /\bGPA\b|grade point average/i },
  { label: 'PE license', pattern: /\bprofessional engineer(ing)? licen[cs]e|\bP\.E\.(?=\s|,|$)|\blicensed (professional )?engineer/i },
  { label: 'EIT certification', pattern: /\bE\.?I\.?T\.?\b|engineer[- ]in[- ]training/i },
  { label: 'FE exam', pattern: /\bFE exam\b|fundamentals of engineering/i },
  { label: 'OSHA certification', pattern: /\bOSHA[- ]?(10|30)\b/i },
  { label: 'LEED credential', pattern: /\bLEED\b/ },
  { label: "Dean's List", pattern: /dean'?s list/i }
]

const compact = (s: string) => s.toLowerCase().replace(/[\s.\-_/]+/g, '')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Returns credentials and software named in `text` that neither the resume nor
 * `alreadyPresent` (e.g. the snippet a suggestion replaces) mentions.
 */
export function unsupportedTerms(rawText: string, resume: string, alreadyPresent = ''): string[] {
  // "[Add: ...]" placeholders tell the student what to add; they aren't claims.
  const text = rawText.replace(/\[Add:[^\]]*\]/g, ' ')
  const support = compact(`${resume} ${alreadyPresent}`)
  const supportRaw = `${resume}\n${alreadyPresent}`
  const found: string[] = []

  for (const name of KNOWN_SOFTWARE) {
    // Software names are proper nouns; matching case-sensitively avoids "excel at" false hits.
    const re = new RegExp(`(^|[^A-Za-z0-9])${escapeRe(name)}(?![A-Za-z0-9])`)
    if (re.test(text) && !support.includes(compact(name))) found.push(name)
  }
  for (const c of CREDENTIALS) {
    if (c.pattern.test(text) && !c.pattern.test(supportRaw)) found.push(c.label)
  }
  return found
}
