/**
 * Opportunities (postings, target firms, manual imports) and the last discovery run.
 * Main process only.
 */
import { randomUUID } from 'node:crypto'
import type {
  DiscoveryInput,
  DiscoveryRun,
  FirmDossier,
  FitCheck,
  LinkCheck,
  ListingType,
  Opportunity,
  OpportunityPatch,
  OpportunityRequirements,
  OpportunityStatus,
  ResumeSent,
  TailoringTips
} from '@shared/types'
import { OPPORTUNITY_STATUSES } from '@shared/types'
import { getDb } from '../db/database'
import { AppFailure } from './errors'
import { readRaw, writeRaw } from './settingsService'

interface OpportunityRow {
  id: string
  company_name: string
  role_title: string
  city: string | null
  sub_discipline: string | null
  listing_type: ListingType | null
  source_url: string | null
  raw_description: string | null
  deadline: string | null
  status: string
  dossier_json: string | null
  fit_check_json: string | null
  requirements_json: string | null
  link_check_json: string | null
  stars: number | null
  stars_by_student: number
  tailoring_json: string | null
  resume_sent_json: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function toOpportunity(row: OpportunityRow): Opportunity {
  const status = (OPPORTUNITY_STATUSES as readonly string[]).includes(row.status)
    ? (row.status as OpportunityStatus)
    : 'bookmarked'
  return {
    id: row.id,
    companyName: row.company_name,
    roleTitle: row.role_title,
    city: row.city,
    subDiscipline: row.sub_discipline,
    listingType: row.listing_type ?? 'manual',
    sourceUrl: row.source_url,
    rawDescription: row.raw_description,
    deadline: row.deadline,
    status,
    dossier: parseJson<FirmDossier>(row.dossier_json),
    fitCheck: parseJson<FitCheck>(row.fit_check_json),
    requirements: parseJson<OpportunityRequirements>(row.requirements_json),
    linkCheck: parseJson<LinkCheck>(row.link_check_json),
    stars: row.stars,
    starsByStudent: row.stars_by_student === 1,
    tailoring: parseJson<TailoringTips>(row.tailoring_json),
    resumeSent: parseJson<ResumeSent>(row.resume_sent_json),
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function listOpportunities(): Opportunity[] {
  const rows = getDb().prepare('SELECT * FROM opportunities ORDER BY updated_at DESC, created_at DESC').all()
  return (rows as OpportunityRow[]).map(toOpportunity)
}

export function getOpportunity(id: string): Opportunity {
  const row = getDb().prepare('SELECT * FROM opportunities WHERE id = ?').get(id) as OpportunityRow | undefined
  if (!row) throw new AppFailure('not_found', 'That opportunity no longer exists. It may have been removed.')
  return toOpportunity(row)
}

export function findOpportunity(companyName: string, roleTitle: string): Opportunity | null {
  const row = getDb()
    .prepare('SELECT * FROM opportunities WHERE lower(company_name) = lower(?) AND lower(role_title) = lower(?) LIMIT 1')
    .get(companyName.trim(), roleTitle.trim()) as OpportunityRow | undefined
  return row ? toOpportunity(row) : null
}

export interface NewOpportunity {
  companyName: string
  roleTitle: string
  city: string | null
  subDiscipline: string | null
  listingType: ListingType
  sourceUrl: string | null
  rawDescription: string | null
  deadline: string | null
  requirements?: OpportunityRequirements | null
  linkCheck?: LinkCheck | null
}

export function createOpportunity(input: NewOpportunity): Opportunity {
  const id = randomUUID()
  getDb()
    .prepare(
      `INSERT INTO opportunities (id, company_name, role_title, city, sub_discipline, listing_type, source_url, raw_description, deadline, requirements_json, link_check_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.companyName,
      input.roleTitle,
      input.city,
      input.subDiscipline,
      input.listingType,
      input.sourceUrl,
      input.rawDescription,
      input.deadline,
      input.requirements ? JSON.stringify(input.requirements) : null,
      input.linkCheck ? JSON.stringify(input.linkCheck) : null
    )
  return getOpportunity(id)
}

/** REQ-RES-02: stars from the fit check's match level, unless the student set them. */
const STARS_FROM_FIT: Record<FitCheck['matchLevel'], number> = { Strong: 4, Moderate: 3, Stretch: 2 }

/** Status, deadline and notes changes from the tracker (REQ-TRK-02). */
export function updateOpportunity(id: string, patch: OpportunityPatch): Opportunity {
  getOpportunity(id) // throws not_found
  const db = getDb()
  db.transaction(() => {
    if (patch.status !== undefined) db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run(patch.status, id)
    if (patch.deadline !== undefined) db.prepare('UPDATE opportunities SET deadline = ? WHERE id = ?').run(patch.deadline, id)
    if (patch.notes !== undefined) db.prepare('UPDATE opportunities SET notes = ? WHERE id = ?').run(patch.notes, id)
    // REQ-RES-03: stars the student sets are theirs; clearing them lets the fit check set them again.
    if (patch.stars !== undefined) {
      if (patch.stars === null) {
        const fit = getOpportunity(id).fitCheck
        db.prepare('UPDATE opportunities SET stars = ?, stars_by_student = 0 WHERE id = ?').run(fit ? (STARS_FROM_FIT[fit.matchLevel] ?? null) : null, id)
      } else {
        db.prepare('UPDATE opportunities SET stars = ?, stars_by_student = 1 WHERE id = ?').run(patch.stars, id)
      }
    }
    if (patch.resumeSent !== undefined) {
      db.prepare('UPDATE opportunities SET resume_sent_json = ? WHERE id = ?').run(patch.resumeSent ? JSON.stringify(patch.resumeSent) : null, id)
    }
    if (patch.tailoringItem !== undefined) {
      // One item at a time, so two quick ticks can't overwrite each other.
      const tips = getOpportunity(id).tailoring
      const item = patch.tailoringItem
      if (tips) {
        const next: TailoringTips = { ...tips, items: tips.items.map((t) => (t.id === item.id ? { ...t, done: item.done } : t)) }
        db.prepare('UPDATE opportunities SET tailoring_json = ? WHERE id = ?').run(JSON.stringify(next), id)
      }
    }
    db.prepare('UPDATE opportunities SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id)
  })()
  return getOpportunity(id)
}

export function saveLinkCheck(id: string, check: LinkCheck): Opportunity {
  getDb()
    .prepare('UPDATE opportunities SET link_check_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(JSON.stringify(check), id)
  return getOpportunity(id)
}

export function saveRequirements(id: string, requirements: OpportunityRequirements): Opportunity {
  getDb()
    .prepare('UPDATE opportunities SET requirements_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(JSON.stringify(requirements), id)
  return getOpportunity(id)
}

export function saveDossier(id: string, dossier: FirmDossier): Opportunity {
  getDb()
    .prepare(
      `UPDATE opportunities
         SET dossier_json = ?,
             status = CASE WHEN status = 'bookmarked' THEN 'researching' ELSE status END,
             updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
    .run(JSON.stringify(dossier), id)
  return getOpportunity(id)
}

export function saveFitCheck(id: string, fitCheck: FitCheck): Opportunity {
  getDb()
    .prepare(
      `UPDATE opportunities
         SET fit_check_json = ?,
             stars = CASE WHEN stars_by_student = 1 THEN stars ELSE ? END,
             updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
    .run(JSON.stringify(fitCheck), STARS_FROM_FIT[fitCheck.matchLevel] ?? null, id)
  return getOpportunity(id)
}

export function saveTailoring(id: string, tips: TailoringTips): Opportunity {
  getDb()
    .prepare('UPDATE opportunities SET tailoring_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(JSON.stringify(tips), id)
  return getOpportunity(id)
}

/** Moves an opportunity to "Drafting" once a cover letter is started, unless it's further along. */
export function markDrafting(id: string): void {
  getDb()
    .prepare(
      `UPDATE opportunities SET status = 'drafting', updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status IN ('bookmarked', 'researching')`
    )
    .run(id)
}

export function removeOpportunity(id: string): void {
  getDb().prepare('DELETE FROM opportunities WHERE id = ?').run(id)
  // Keep the saved searches in sync so the item can be saved again.
  const history = getDiscoveryHistory()
  if (history.some((r) => r.items.some((i) => i.savedOpportunityId === id))) {
    writeHistory(
      history.map((r) => ({
        ...r,
        items: r.items.map((i) => (i.savedOpportunityId === id ? { ...i, savedOpportunityId: null } : i))
      }))
    )
  }
}

// --- Saved discovery searches -------------------------------------------------------

/*
 * One saved search per sub-discipline and city, most recently run first. Re-running a search
 * replaces its results (marking what's new since last time), so the list grows with the
 * student's interests, not with how often they search.
 */
const HISTORY_KEY = 'discovery_history'
const LEGACY_LAST_KEY = 'discovery_last'
export const MAX_SAVED_SEARCHES = 12

/**
 * The saved-search slot a search belongs to: its sub-discipline, city and radius. A different
 * radius is a different search area, so it gets its own card rather than replacing this one.
 * Keep in step with discoveryRunKey in the renderer (views/Discover.tsx).
 */
export function discoveryRunId(input: DiscoveryInput): string {
  const discipline = input.subDisciplines.join('+')
  const city = input.cities.map((c) => `${c.name.trim().toLowerCase()}@${c.radiusMiles ?? 'any'}`).join('+')
  return `${discipline}|${city}`
}

function writeHistory(runs: DiscoveryRun[]): void {
  writeRaw(HISTORY_KEY, JSON.stringify(runs.slice(0, MAX_SAVED_SEARCHES)))
}

export function getDiscoveryHistory(): DiscoveryRun[] {
  const runs = parseJson<DiscoveryRun[]>(readRaw(HISTORY_KEY) ?? null)
  // Ids are always derived from the search itself, so runs stored under an older id scheme
  // still match their refreshes.
  if (runs) return runs.map((r) => ({ ...r, id: discoveryRunId(r.input) }))
  // Before saved searches existed only the last run was kept: carry it over.
  const legacy = parseJson<DiscoveryRun>(readRaw(LEGACY_LAST_KEY) ?? null)
  return legacy ? [{ ...legacy, id: legacy.id ?? discoveryRunId(legacy.input) }] : []
}

export function getLastDiscovery(): DiscoveryRun | null {
  return getDiscoveryHistory()[0] ?? null
}

const itemIdentity = (i: { companyName: string; roleTitle: string }) =>
  `${i.companyName.trim().toLowerCase()}|${i.roleTitle.trim().toLowerCase()}`

/**
 * Stores a finished search in its slot and moves it to the front. When the slot had an earlier
 * run, results it didn't have are marked new. Returns the run as stored.
 */
export function saveDiscoveryRun(run: DiscoveryRun): DiscoveryRun {
  const history = getDiscoveryHistory()
  const previous = history.find((r) => r.id === run.id)
  const seen = previous ? new Set(previous.items.map(itemIdentity)) : null
  const stored: DiscoveryRun = {
    ...run,
    items: run.items.map((i) => ({ ...i, isNew: seen ? !seen.has(itemIdentity(i)) : false }))
  }
  writeHistory([stored, ...history.filter((r) => r.id !== run.id)])
  return stored
}

/** Updates one saved search in place (for example, marking a result as saved). */
export function updateDiscoveryRun(id: string, update: (run: DiscoveryRun) => DiscoveryRun): void {
  writeHistory(getDiscoveryHistory().map((r) => (r.id === id ? update(r) : r)))
}

export function removeDiscoveryRun(id: string): DiscoveryRun[] {
  const next = getDiscoveryHistory().filter((r) => r.id !== id)
  writeHistory(next)
  return next
}
