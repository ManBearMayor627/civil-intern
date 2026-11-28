import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import type {
  DocumentRecord,
  DocumentType,
  SubDiscipline,
  TargetCity,
  UserProfile
} from '@shared/types'
import { SUB_DISCIPLINES } from '@shared/types'
import { letterDetailsPatchSchema, targetCitySchema } from '@shared/schemas'
import { EMPTY_LETTER_DETAILS, type LetterDetails } from '@shared/letters'
import { getDb } from '../db/database'

// --- user_profile (REQ-PROF-03) ----------------------------------------------------

interface ProfileRow {
  full_name: string | null
  email: string | null
  phone: string | null
  university: string | null
  graduation_year: string | null
  target_cities_json: string | null
  sub_disciplines_json: string | null
  skills_json: string | null
  letter_details_json: string | null
  updated_at: string | null
}

/** Stored letter details, re-validated field by field so one bad value can't hide the rest. */
function parseLetterDetails(raw: string | null | undefined): LetterDetails {
  let v: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(raw ?? '{}') as unknown
    if (parsed && typeof parsed === 'object') v = parsed as Record<string, unknown>
  } catch {
    // fall through to defaults
  }
  const out: LetterDetails = { ...EMPTY_LETTER_DETAILS }
  for (const key of Object.keys(EMPTY_LETTER_DETAILS) as (keyof LetterDetails)[]) {
    const r = letterDetailsPatchSchema.safeParse({ [key]: v[key] })
    if (r.success && r.data[key] !== undefined) (out as unknown as Record<string, unknown>)[key] = r.data[key]
  }
  return out
}

function parseJsonArray(raw: string | null): unknown[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function getProfile(): UserProfile {
  const row = getDb().prepare('SELECT * FROM user_profile WHERE id = 1').get() as ProfileRow | undefined
  // Stored JSON is re-validated on read so a hand-edited DB can't crash the UI.
  const cities = parseJsonArray(row?.target_cities_json ?? null).flatMap((c) => {
    const r = targetCitySchema.safeParse(c)
    return r.success ? [r.data] : []
  })
  const subs = parseJsonArray(row?.sub_disciplines_json ?? null).filter((s): s is SubDiscipline =>
    (SUB_DISCIPLINES as readonly unknown[]).includes(s)
  )
  const skills = parseJsonArray(row?.skills_json ?? null).filter((s): s is string => typeof s === 'string')
  return {
    fullName: row?.full_name ?? '',
    email: row?.email ?? '',
    phone: row?.phone ?? '',
    university: row?.university ?? '',
    graduationYear: row?.graduation_year ?? '',
    targetCities: cities,
    subDisciplines: subs,
    skills,
    letterDetails: parseLetterDetails(row?.letter_details_json),
    updatedAt: row?.updated_at ?? null
  }
}

/** Case-insensitive de-duplication that keeps the first spelling the user typed. */
function dedupe<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const k = key(item).trim().toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export function updateProfile(
  patch: Partial<Omit<UserProfile, 'updatedAt' | 'letterDetails'>> & { letterDetails?: Partial<LetterDetails> }
): UserProfile {
  const current = getProfile()
  // Letter details are merged field by field, so the form can save one answer at a time.
  const next = { ...current, ...patch, letterDetails: { ...current.letterDetails, ...patch.letterDetails } }
  const cities: TargetCity[] = dedupe(next.targetCities, (c) => c.name)
  const subs = SUB_DISCIPLINES.filter((s) => next.subDisciplines.includes(s)) // canonical order
  const skills = dedupe(next.skills, (s) => s)

  getDb()
    .prepare(
      `INSERT INTO user_profile (id, full_name, email, phone, university, graduation_year,
         target_cities_json, sub_disciplines_json, skills_json, letter_details_json, updated_at)
       VALUES (1, @fullName, @email, @phone, @university, @graduationYear, @cities, @subs, @skills, @letter, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         full_name = excluded.full_name, email = excluded.email, phone = excluded.phone,
         university = excluded.university, graduation_year = excluded.graduation_year,
         target_cities_json = excluded.target_cities_json,
         sub_disciplines_json = excluded.sub_disciplines_json,
         skills_json = excluded.skills_json, letter_details_json = excluded.letter_details_json,
         updated_at = CURRENT_TIMESTAMP`
    )
    .run({
      fullName: next.fullName,
      email: next.email,
      phone: next.phone,
      university: next.university,
      graduationYear: next.graduationYear,
      cities: JSON.stringify(cities),
      subs: JSON.stringify(subs),
      skills: JSON.stringify(skills),
      letter: JSON.stringify(next.letterDetails)
    })
  return getProfile()
}

// --- documents (REQ-PROF-01) -------------------------------------------------------
// One current document per type: re-uploading replaces the previous text.

const DEFAULT_TITLES: Record<DocumentType, string> = {
  master_resume: 'Master Resume',
  base_cover_letter: 'Base Cover Letter'
}

interface DocumentRow {
  id: string
  type: DocumentType
  title: string
  original_filename: string | null
  extracted_text: string
  created_at: string
  updated_at: string
}

function toRecord(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    originalFilename: row.original_filename,
    extractedText: row.extracted_text,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function listDocuments(): DocumentRecord[] {
  const rows = getDb()
    .prepare('SELECT * FROM documents ORDER BY type, updated_at DESC')
    .all() as DocumentRow[]
  // Defensive: only the newest row per type is current.
  const seen = new Set<DocumentType>()
  return rows.filter((r) => (seen.has(r.type) ? false : (seen.add(r.type), true))).map(toRecord)
}

export function getDocument(type: DocumentType): DocumentRecord | null {
  return listDocuments().find((d) => d.type === type) ?? null
}

/**
 * Creates or replaces the document for `type`.
 * `originalFilename: undefined` keeps the existing filename (plain edits); `null` clears it.
 */
export function upsertDocument(type: DocumentType, text: string, originalFilename?: string | null): DocumentRecord {
  const db = getDb()
  const existing = getDocument(type)
  const filename = originalFilename === undefined ? (existing?.originalFilename ?? null) : originalFilename
  const safeName = filename ? basename(filename) : null

  db.transaction(() => {
    if (existing) {
      db.prepare(
        `UPDATE documents SET extracted_text = ?, original_filename = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
      ).run(text, safeName, existing.id)
      db.prepare('DELETE FROM documents WHERE type = ? AND id <> ?').run(type, existing.id)
    } else {
      db.prepare(
        `INSERT INTO documents (id, type, title, original_filename, extracted_text) VALUES (?, ?, ?, ?, ?)`
      ).run(randomUUID(), type, DEFAULT_TITLES[type], safeName, text)
    }
  })()
  return getDocument(type) as DocumentRecord
}

export function removeDocument(type: DocumentType): void {
  getDb().prepare('DELETE FROM documents WHERE type = ?').run(type)
}
