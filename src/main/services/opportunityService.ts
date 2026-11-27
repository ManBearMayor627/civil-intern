/**
 * Opportunities (postings, target firms, manual imports) and the last discovery run.
 * Main process only.
 */
import { randomUUID } from 'node:crypto'
import type {
  DiscoveryRun,
  FirmDossier,
  FitCheck,
  LinkCheck,
  ListingType,
  Opportunity,
  OpportunityPatch,
  OpportunityRequirements,
  OpportunityStatus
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

/** Status, deadline and notes changes from the tracker (REQ-TRK-02). */
export function updateOpportunity(id: string, patch: OpportunityPatch): Opportunity {
  getOpportunity(id) // throws not_found
  const db = getDb()
  db.transaction(() => {
    if (patch.status !== undefined) db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run(patch.status, id)
    if (patch.deadline !== undefined) db.prepare('UPDATE opportunities SET deadline = ? WHERE id = ?').run(patch.deadline, id)
    if (patch.notes !== undefined) db.prepare('UPDATE opportunities SET notes = ? WHERE id = ?').run(patch.notes, id)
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
    .prepare('UPDATE opportunities SET fit_check_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(JSON.stringify(fitCheck), id)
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
  // Keep the saved discovery results in sync so the item can be saved again.
  const run = getLastDiscovery()
  if (run?.items.some((i) => i.savedOpportunityId === id)) {
    saveLastDiscovery({
      ...run,
      items: run.items.map((i) => (i.savedOpportunityId === id ? { ...i, savedOpportunityId: null } : i))
    })
  }
}

// --- Last discovery run ------------------------------------------------------------

const LAST_DISCOVERY_KEY = 'discovery_last'

export function getLastDiscovery(): DiscoveryRun | null {
  return parseJson<DiscoveryRun>(readRaw(LAST_DISCOVERY_KEY) ?? null)
}

export function saveLastDiscovery(run: DiscoveryRun): void {
  writeRaw(LAST_DISCOVERY_KEY, JSON.stringify(run))
}
