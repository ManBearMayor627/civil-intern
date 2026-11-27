/**
 * Checks that links shown to the user actually lead somewhere useful. Main process only.
 *
 * AI search answers can point at pages that 404, at postings that have closed, or at temporary
 * redirect links. Before a link is shown, we request it and look for hard failures (404/410),
 * "soft 404" pages ("this job is no longer available"), and redirects to a site's home page.
 */
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { LinkCheck, LinkSite } from '@shared/types'

const TIMEOUT_MS = 10_000
const MAX_BYTES = 400_000
// A generic desktop browser UA: many career sites reject unknown clients. Nothing identifying.
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

/** Temporary redirect links some search providers return (e.g. Gemini grounding). */
const REDIRECT_HOSTS = ['vertexaisearch.cloud.google.com']

const CLOSED_RE =
  /no longer (accepting applications|available|open|active)|(position|job|posting|requisition|opening) (has been|is) (filled|closed|removed|expired|no longer available)|(job|posting) (has )?expired|applications? (are|is) (now )?closed|this (job|posting|position) (is )?closed/i
const NOT_FOUND_RE =
  /page (was )?not found|page (cannot|can't|could not|couldn't) be found|(job|posting|position|opening) (was )?not found|(job|posting) (could not|couldn't|cannot) be found|the (job|page) you('re| are) looking for|we couldn.t find (that|the|this) (page|job|posting)|error 404|404 (error|not found)/i

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    return (
      a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
    )
  }
  const v6 = ip.toLowerCase()
  return v6 === '::1' || v6 === '::' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80') || v6.startsWith('::ffff:127.') || v6.startsWith('::ffff:10.') || v6.startsWith('::ffff:192.168.')
}

/** Refuses anything that isn't a public http(s) address, so AI-provided links can't probe the local network. */
async function assertPublic(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('not http')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (/^(localhost|.*\.local|.*\.internal|.*\.lan)$/i.test(host)) throw new Error('private host')
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error('private address')
}

async function readText(res: Response): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.byteLength
  }
  void reader.cancel().catch(() => {})
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks))
}

function visibleText(html: string): string {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ''
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/\s+/g, ' ')
  return `${title} ${body}`.slice(0, 60_000)
}

const now = () => new Date().toISOString()

// --- Site classification ----------------------------------------------------------

/** Applicant-tracking systems: a posting hosted here is the employer's own listing. */
const ATS_HOSTS = [
  'myworkdayjobs.com', 'myworkdaysite.com', 'workday.com', 'greenhouse.io', 'lever.co', 'icims.com', 'taleo.net',
  'successfactors.com', 'successfactors.eu', 'sapsf.com', 'oraclecloud.com', 'smartrecruiters.com', 'jobvite.com',
  'ultipro.com', 'ukg.com', 'ukg.net', 'adp.com', 'paylocity.com', 'bamboohr.com', 'applytojob.com', 'breezy.hr',
  'workable.com', 'dayforcehcm.com', 'recruitee.com', 'ashbyhq.com', 'jazzhr.com', 'paycomonline.net', 'phenompeople.com',
  'avature.net', 'eightfold.ai', 'brassring.com', 'kenexa.com', 'csod.com', 'silkroad.com', 'hrmdirect.com', 'clearcompany.com',
  // Public-sector hiring systems are the agency's own listings.
  'usajobs.gov', 'governmentjobs.com', 'calcareers.ca.gov'
]

/** Job boards and aggregators: acceptable only when the employer's own listing can't be found. */
export const JOB_BOARD_HOSTS = [
  'zapply.jobs', 'zapply.com', 'indeed.com', 'linkedin.com', 'glassdoor.com', 'ziprecruiter.com', 'simplyhired.com',
  'monster.com', 'careerbuilder.com', 'joinhandshake.com', 'handshake.com', 'internships.com', 'wayup.com', 'builtin.com',
  'lensa.com', 'jooble.org', 'talent.com', 'snagajob.com', 'theladders.com', 'dice.com', 'ripplematch.com', 'idealist.org',
  'chegg.com', 'internshala.com', 'jobright.ai', 'adzuna.com', 'careerjet.com', 'getwork.com',
  'learn4good.com', 'aecjobbank.com', 'tealhq.com',
  'levels.fyi', 'salary.com', 'jobleads.com', 'whatjobs.com', 'jobilize.com', 'recruit.net', 'neuvoo.com', 'trabajo.org',
  'bebee.com', 'jobs.com', 'job.com', 'diversityjobs.com', 'collegerecruiter.com', 'internjobs.com', 'jobted.com'
]

const GENERIC_COMPANY_WORDS = new Set([
  'the', 'and', 'inc', 'llc', 'ltd', 'llp', 'pllc', 'corp', 'corporation', 'company', 'co', 'group', 'associates',
  'engineering', 'engineers', 'consulting', 'consultants', 'services', 'design', 'partners', 'international', 'global', 'usa'
])

function hostMatches(host: string, list: string[]): boolean {
  return list.some((d) => host === d || host.endsWith(`.${d}`))
}

function companyTokens(company: string | undefined): string[] {
  if (!company) return []
  const words = company.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2)
  const distinctive = words.filter((w) => !GENERIC_COMPANY_WORDS.has(w))
  // Also try the initials-free joined name, e.g. "kimleyhorn" for "Kimley-Horn".
  const joined = distinctive.join('')
  return [...new Set([...distinctive.filter((w) => w.length >= 3), ...(joined.length >= 4 ? [joined] : [])])]
}

/** employer: the firm's own domain; ats: its hiring system; job_board: an aggregator; other: anything else. */
export function classifySite(rawUrl: string, company?: string): LinkSite {
  let host: string
  try {
    host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return 'other'
  }
  if (hostMatches(host, JOB_BOARD_HOSTS)) return 'job_board'
  if (hostMatches(host, ATS_HOSTS)) return 'ats'
  const flatHost = host.replace(/[^a-z0-9]/g, '')
  if (companyTokens(company).some((t) => flatHost.includes(t))) return 'employer'
  return 'other'
}

/** A careers landing page, job search page or home page rather than one specific listing. */
function isGenericPage(u: URL): boolean {
  const path = u.pathname.toLowerCase().replace(/\/+$/, '')
  if (path === '' || path === '/index.html') return true
  const segs = path.split('/').filter(Boolean)
  const genericSeg = /^(en|us|en-us|en_us|careers?|jobs?|join(-us)?|work-with-us|opportunities|openings|search|search-jobs|job-search|students?|internships?|interns|early-careers?|university|campus|graduates?|apply|positions|vacancies|all-jobs|results)$/
  if (segs.every((s) => genericSeg.test(s))) return true
  // Job search results (?q=, ?keywords=) without a specific job id.
  if (/[?&](q|query|keywords?|search|k)=/i.test(u.search) && !/\d{4,}/.test(path)) return true
  return false
}

function mentions(text: string, token: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text)
}

/** Redirect targets declared inside the page: meta refresh, canonical/og:url, or a script redirect. */
function inPageTargets(html: string, base: string): URL[] {
  const found: string[] = []
  const meta = /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"'>\s]+)/i.exec(html)
  if (meta) found.push(meta[1])
  const canon = /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html) ?? /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i.exec(html)
  if (canon) found.push(canon[1])
  const og = /<meta[^>]+property=["']og:url["'][^>]*content=["']([^"']+)["']/i.exec(html)
  if (og) found.push(og[1])
  const js = /(?:window\.|document\.|top\.)?location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*["']([^"']+)["']/i.exec(html)
  if (js) found.push(js[1])
  const urls: URL[] = []
  for (const f of found) {
    try {
      urls.push(new URL(f.replace(/&amp;/g, '&'), base))
    } catch {
      // ignore
    }
  }
  return urls
}

// --- The check --------------------------------------------------------------------

/**
 * Requests `url` and classifies it.
 * - live: loads, and is the right kind of page (for postings: a specific listing naming the firm).
 * - unconfirmed: probably fine but couldn't be confirmed (blocked, script-only page, network).
 * - closed: the page says the posting is closed.
 * - broken: missing page, a redirect to a home/careers page, a job-board page that no longer
 *   shows the listing, or not a public address.
 */
export async function checkLink(
  rawUrl: string,
  expect: { company?: string; role?: string; kind?: 'posting' | 'page' } = {}
): Promise<LinkCheck> {
  const kind = expect.kind ?? 'page'
  const site = classifySite(rawUrl, expect.company)
  const result = (r: Omit<LinkCheck, 'checkedAt' | 'site'>): LinkCheck => ({ ...r, site, checkedAt: now() })

  let url: URL
  try {
    url = new URL(rawUrl)
    await assertPublic(url)
  } catch {
    return result({ status: 'broken', finalUrl: null, httpStatus: null, reason: 'Not a valid public web address.' })
  }
  if (kind === 'posting' && isGenericPage(url)) {
    return result({
      status: 'broken',
      finalUrl: url.toString(),
      httpStatus: null,
      reason: 'The link goes to a general careers or search page, not this specific listing.'
    })
  }

  let res: Response
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8', 'accept-language': 'en-US,en;q=0.9' }
    })
  } catch {
    return result({
      status: 'unconfirmed',
      finalUrl: null,
      httpStatus: null,
      reason: 'The site didn’t respond to CivilIntern’s check. The link may still work in your browser.'
    })
  }
  const finalUrl = res.url || url.toString()
  const base = { finalUrl, httpStatus: res.status }
  const drop = () => void res.body?.cancel().catch(() => {})

  if (res.status === 404 || res.status === 410) {
    drop()
    return result({ ...base, status: 'broken', reason: `The page doesn’t exist (error ${res.status}).` })
  }
  if (res.status >= 400) {
    drop()
    return result({
      ...base,
      status: 'unconfirmed',
      reason:
        res.status >= 500
          ? `The site returned an error (${res.status}). Try the link again later.`
          : 'The site blocks automated checks, so CivilIntern couldn’t confirm the link. It may still work in your browser.'
    })
  }

  // Server redirect from a specific page to a home or careers landing page: the listing is gone.
  const hadPath = url.pathname.replace(/\/+$/, '').length > 1
  try {
    const final = new URL(finalUrl)
    if (hadPath && (final.pathname.replace(/\/+$/, '') === '' || (kind === 'posting' && isGenericPage(final)))) {
      drop()
      return result({ ...base, status: 'broken', reason: 'The link redirects to the site’s home or careers page instead of the listing.' })
    }
  } catch {
    // keep going
  }

  const type = res.headers.get('content-type') ?? ''
  if (!/html|xml|text\/plain/i.test(type)) {
    drop()
    return result({ ...base, status: 'live', reason: 'The link opens a file.' })
  }

  let html: string
  try {
    html = await readText(res)
  } catch {
    return result({ ...base, status: 'unconfirmed', reason: 'The page started loading but couldn’t be read.' })
  }

  // Redirects the browser would follow but a plain request doesn't (scripts, meta refresh, canonical).
  if (hadPath) {
    for (const target of inPageTargets(html, finalUrl)) {
      const targetPath = target.pathname.replace(/\/+$/, '')
      if (targetPath === '' || (kind === 'posting' && isGenericPage(target))) {
        return result({
          ...base,
          status: 'broken',
          reason: 'The page sends you to the site’s home or careers page instead of the listing. It has probably expired.'
        })
      }
    }
  }

  const text = visibleText(html)
  if (CLOSED_RE.test(text)) return result({ ...base, status: 'closed', reason: 'The page says this posting is closed or no longer available.' })
  if (NOT_FOUND_RE.test(text)) return result({ ...base, status: 'broken', reason: 'The page says it can’t be found.' })

  const lower = text.toLowerCase()
  const tokens = companyTokens(expect.company)
  const mentionsCompany = tokens.length === 0 || tokens.some((t) => mentions(lower, t))
  const mentionsRole = /\bintern(ship)?s?\b|\bco-?op\b/.test(lower)

  if (site === 'job_board' && kind === 'posting' && (!mentionsCompany || !mentionsRole)) {
    // Job boards render listings server-side; if the firm and role aren't on the page, the listing is gone.
    return result({
      ...base,
      status: 'broken',
      reason: `This job board page doesn’t show ${expect.company ?? 'the firm'}’s listing anymore. It has probably expired.`
    })
  }
  if (kind === 'posting' ? mentionsCompany && mentionsRole : mentionsCompany || mentionsRole) {
    return result({ ...base, status: 'live', reason: 'The page loaded and shows the listing.' })
  }
  return result({
    ...base,
    status: 'unconfirmed',
    reason: 'The page loaded but builds its content with scripts, so CivilIntern couldn’t confirm it’s the right listing.'
  })
}

/** Checks many links with limited parallelism. */
export async function checkLinks(
  items: { url: string; company?: string; role?: string; kind?: 'posting' | 'page' }[],
  concurrency = 5
): Promise<Map<string, LinkCheck>> {
  const results = new Map<string, LinkCheck>()
  const queue = [...new Map(items.map((i) => [i.url, i])).values()]
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      results.set(item.url, await checkLink(item.url, item))
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker))
  return results
}

/**
 * Replaces temporary search-provider redirect links with their real destination, so links
 * keep working after the redirect expires and can be matched exactly.
 */
export async function resolveRedirectLinks<T extends { url: string }>(sources: T[]): Promise<T[]> {
  return Promise.all(
    sources.map(async (s) => {
      let host: string
      try {
        host = new URL(s.url).hostname
      } catch {
        return s
      }
      if (!REDIRECT_HOSTS.includes(host)) return s
      try {
        const res = await fetch(s.url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'user-agent': USER_AGENT } })
        void res.body?.cancel().catch(() => {})
        const location = res.headers.get('location')
        if (location && /^https?:\/\//i.test(location)) return { ...s, url: location }
      } catch {
        // keep the redirect link; it will be checked like any other
      }
      return s
    })
  )
}
