/**
 * Local, free checks of a cover letter against the civil engineering framework
 * (ASCE career guidance + engineering career center guides). No AI involved.
 */
import type { Opportunity } from '@shared/types'
import { KNOWN_SOFTWARE } from '@shared/types'

export type CheckStatus = 'ok' | 'warn' | 'info'

export interface LetterCheck {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

/** Every "[Add: ...]" placeholder with its position, in order. */
export function findPlaceholders(text: string): { start: number; end: number; text: string }[] {
  const out: { start: number; end: number; text: string }[] = []
  const re = /\[Add:[^\]]*\]/g
  for (let m = re.exec(text); m; m = re.exec(text)) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] })
  return out
}

const CLICHES = [
  'team player',
  'hard-working',
  'hardworking',
  'hard worker',
  'detail-oriented',
  'detail oriented',
  'passionate about',
  'fast learner',
  'quick learner',
  'self-starter',
  'go-getter',
  'think outside the box',
  'results-driven',
  'dynamic',
  'synergy',
  'to whom it may concern'
]

const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0)
const stripPlaceholders = (t: string) => t.replace(/\[Add:[^\]]*\]/g, ' ')

function paragraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export function checkLetter(text: string, opp: Opportunity, resume: string | null): LetterCheck[] {
  const checks: LetterCheck[] = []
  const body = stripPlaceholders(text)
  const lower = body.toLowerCase()
  const paras = paragraphs(text)
  const n = words(text)

  // Length (ASCE tip 6, Cornell): one page, 3-4 paragraphs.
  checks.push({
    id: 'length',
    label: 'One page, about 250–350 words',
    status: n >= 220 && n <= 420 ? 'ok' : 'warn',
    detail: n < 220 ? `${n} words: a little short. Add evidence or firm detail.` : n > 420 ? `${n} words: trim to keep it to one page.` : `${n} words.`
  })

  // Greeting (ASCE tip 2).
  const first = paras[0] ?? ''
  const generic = /to whom it may concern|dear sir|dear madam|dear sir or madam/i.test(first)
  const hiringManager = /^dear hiring (manager|team)/i.test(first)
  checks.push({
    id: 'greeting',
    label: 'Greeting to a person',
    status: generic ? 'warn' : hiringManager ? 'info' : /^dear\s/i.test(first) ? 'ok' : 'warn',
    detail: generic
      ? 'Replace the generic greeting. ASCE suggests finding the hiring contact’s name, even by calling the firm.'
      : hiringManager
        ? 'Fine, but a name is better. Check the posting, the firm’s website or LinkedIn for the recruiter.'
        : /^dear\s/i.test(first)
          ? 'Addressed to a named contact.'
          : 'Start with “Dear …,”.'
  })

  // Hook (ASCE tip 1).
  const opening = paras.find((p, i) => i > 0 || !/^dear\s/i.test(p)) ?? ''
  const weakOpen = /^(i am writing|i'm writing|my name is|i would like to apply|i am applying|i am interested in applying)/i.test(opening)
  checks.push({
    id: 'hook',
    label: 'Opens with a hook',
    status: !opening ? 'warn' : weakOpen ? 'warn' : 'ok',
    detail: weakOpen
      ? 'Lead with something specific you’ve done that connects to this firm’s work, not “I am writing to apply”.'
      : 'The first paragraph doesn’t start with a stock opener.'
  })

  // Evidence with numbers (ASCE tip 5).
  // Ignore years and digits inside software names (Civil 3D, RISA-3D, Primavera P6).
  const withoutNames = KNOWN_SOFTWARE.reduce((t, name) => t.split(name).join(' '), body)
  const hasNumbers = /\d/.test(withoutNames.replace(/\b(19|20)\d{2}\b/g, ''))
  checks.push({
    id: 'numbers',
    label: 'Evidence with numbers',
    status: hasNumbers ? 'ok' : 'warn',
    detail: hasNumbers
      ? 'Includes concrete figures.'
      : 'Add a number where your resume supports one: sites, team size, budget, hours, or a result.'
  })

  // Research (ASCE tip 3).
  const companyToken = opp.companyName.toLowerCase().split(/[^a-z0-9]+/).find((w) => w.length >= 3) ?? ''
  const mentionsFirm = companyToken ? lower.includes(companyToken) : false
  const project = opp.dossier?.projects.find((p) => lower.includes(p.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3).slice(0, 2).join(' ')))
  checks.push({
    id: 'research',
    label: 'Shows research on the firm',
    status: project ? 'ok' : mentionsFirm ? 'info' : 'warn',
    detail: project
      ? `Mentions ${project.name}.`
      : opp.dossier?.projects.length
        ? `Mention one of ${opp.companyName}’s projects, such as ${opp.dossier.projects[0].name}.`
        : mentionsFirm
          ? `Names ${opp.companyName}. A specific project or detail from the posting would be stronger.`
          : `Name ${opp.companyName} and something specific about its work.`
  })

  // Keywords the resume supports (ASCE tip 4).
  const reqText = (opp.requirements?.items ?? []).map((r) => r.text).join(' \n ')
  if (reqText && resume) {
    const resumeLower = resume.toLowerCase()
    const missing = KNOWN_SOFTWARE.filter(
      (s) => reqText.includes(s) && resumeLower.includes(s.toLowerCase()) && !body.includes(s)
    )
    checks.push({
      id: 'keywords',
      label: 'Uses the posting’s keywords',
      status: missing.length ? 'warn' : 'ok',
      detail: missing.length
        ? `The posting asks for ${missing.join(', ')}, which your resume has but the letter doesn’t mention.`
        : 'Mentions the listed skills your resume supports.'
    })
  }

  // Clichés (ASCE tip 5).
  const found = CLICHES.filter((c) => lower.includes(c))
  checks.push({
    id: 'cliches',
    label: 'No clichés',
    status: found.length ? 'warn' : 'ok',
    detail: found.length ? `Replace “${found.join('”, “')}” with something you can show.` : 'None found.'
  })

  // Employer focus: not every sentence about "I".
  const sentences = body.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 3)
  const iStarts = sentences.filter((s) => /^i\b/i.test(s)).length
  const iShare = sentences.length ? iStarts / sentences.length : 0
  checks.push({
    id: 'focus',
    label: 'Focused on the firm, not “I”',
    status: iShare > 0.45 ? 'warn' : 'ok',
    detail: iShare > 0.45 ? `${iStarts} of ${sentences.length} sentences start with “I”. Rework a few around the firm’s needs.` : 'Good balance.'
  })

  // Closing (ASCE tip 7, CMU).
  const closing = /look forward|welcome the (chance|opportunity)|happy to discuss|follow up|thank you for your (time|consideration)/i.test(body)
  checks.push({
    id: 'closing',
    label: 'Closes with a thank-you and next step',
    status: closing ? 'ok' : 'warn',
    detail: closing ? 'Has a closing and next step.' : 'End by thanking them and saying you’d welcome the chance to discuss the role.'
  })

  // Placeholders.
  const holes = findPlaceholders(text).length
  checks.push({
    id: 'placeholders',
    label: 'Placeholders filled in',
    status: holes ? 'warn' : 'ok',
    detail: holes
      ? `${holes} [Add: …] placeholder${holes === 1 ? '' : 's'} left to fill in or delete.`
      : 'Nothing left to fill in.'
  })

  return checks
}
