import { z } from 'zod'
import { ACADEMIC_STANDINGS, MONTHS, RELOCATION_OPTIONS, gpaValue, isValidIsoDate } from './letters'
import { AI_PROVIDERS, OPPORTUNITY_STATUSES, RESUME_CHANGE_KINDS, RUBRIC_CRITERIA, SUB_DISCIPLINES, SUGGESTION_CATEGORIES } from './types'

// Validation for everything that crosses the IPC boundary into Main, and for every
// structured AI response before it is saved or rendered (see CLAUDE.md).

export const themeSchema = z.enum(['light', 'dark', 'system'])
export const textScaleSchema = z.union([z.literal(100), z.literal(115), z.literal(125)])

export const appSettingsPatchSchema = z
  .object({ theme: themeSchema, textScale: textScaleSchema })
  .partial()
  .strict()

export const providerIdSchema = z.enum(AI_PROVIDERS)

export const providerInputSchema = z
  .object({
    provider: providerIdSchema,
    apiKey: z.string().trim().min(1, 'API key is empty.').max(512).optional(),
    model: z.string().trim().min(1, 'Model ID is required.').max(200),
    baseURL: z.string().trim().max(500).nullable().optional()
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.provider !== 'custom') return
    const parsed = safeUrl(v.baseURL ?? '')
    if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      ctx.addIssue({
        code: 'custom',
        path: ['baseURL'],
        message: 'Custom endpoints need a base URL starting with http:// or https://.'
      })
    }
  })

const modelIdSchema = z.string().trim().min(1).max(200)

/** Per-task model choices; any task left out uses the recommended model. */
export const taskModelsPatchSchema = z
  .object({ extraction: modelIdSchema, research: modelIdSchema, analysis: modelIdSchema, writing: modelIdSchema })
  .partial()
  .strict()
  .nullable()

export const externalUrlSchema = z.string().max(4096)

// --- Profile & documents (Milestone 2) ---------------------------------------------

/** Upper bound for stored document text (~ 60 pages of prose). */
export const MAX_DOCUMENT_CHARS = 200_000

export const documentTypeSchema = z.enum(['master_resume', 'base_cover_letter'])

export const targetCitySchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a city or town.').max(100),
    radiusMiles: z.number().int().min(1).max(500).nullable()
  })
  .strict()

const shortText = (max: number) => z.string().trim().max(max)

const isoDate = z.union([z.literal(''), z.string().refine(isValidIsoDate, 'Use a real date, such as 2027-05-26.')])
const yesNo = z.enum(['Yes', 'No', ''])

/** Partial update of the cover letter details (REQ-CLG-01). */
export const letterDetailsPatchSchema = z
  .object({
    homeLocation: shortText(120),
    major: shortText(120),
    standing: z.enum([...ACADEMIC_STANDINGS, '']),
    graduationMonth: z.enum([...MONTHS, '']),
    gpa: z.union([
      z.literal(''),
      z.string().trim().max(40).refine((g) => gpaValue(g) !== null, 'Enter a GPA between 0 and 4.5, such as 3.4 or 3.4 (major 3.6).')
    ]),
    mentionGpa: z.boolean(),
    availableFrom: isoDate,
    availableTo: isoDate,
    relocation: z.enum([...RELOCATION_OPTIONS, '']),
    driversLicense: yesNo,
    fieldwork: yesNo,
    signoffName: shortText(120)
  })
  .partial()
  .strict()

export const userProfilePatchSchema = z
  .object({
    fullName: shortText(120),
    email: z.union([z.literal(''), z.string().trim().email('That email address doesn’t look right.').max(200)]),
    phone: shortText(40),
    university: shortText(160),
    graduationYear: z.union([z.literal(''), z.string().trim().regex(/^(19|20)\d{2}$/, 'Use a four-digit year.')]),
    targetCities: z.array(targetCitySchema).max(25, 'You can save up to 25 locations.'),
    subDisciplines: z.array(z.enum(SUB_DISCIPLINES)).max(SUB_DISCIPLINES.length),
    skills: z.array(z.string().trim().min(1).max(60)).max(100, 'You can save up to 100 skills.'),
    letterDetails: letterDetailsPatchSchema
  })
  .partial()
  .strict()

export const saveDocumentTextSchema = z
  .object({
    type: documentTypeSchema,
    text: z
      .string()
      .max(MAX_DOCUMENT_CHARS, 'That text is too long to save.')
      .refine((t) => t.trim().length > 0, 'The document text is empty.'),
    originalFilename: z.string().max(260).nullable().optional()
  })
  .strict()

// --- Discovery, dossiers & fit check (Milestone 3): IPC inputs ----------------------

export const opportunityIdSchema = z.string().uuid('Unknown opportunity.')
export const discoveryKeySchema = z.string().min(1).max(64)
// Older multi-choice searches can have long ids (every sub-discipline and city joined).
export const discoveryRunIdSchema = z.string().min(1).max(4000)

export const discoveryInputSchema = z
  .object({
    // One city and one sub-discipline per search: a search's web lookups are split across
    // everything asked for, so a focused search returns deeper results.
    cities: z.array(targetCitySchema).length(1, 'Choose one city or town to search.'),
    subDisciplines: z.array(z.enum(SUB_DISCIPLINES)).length(1, 'Choose one sub-discipline to search.')
  })
  .strict()

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === '' || isHttpUrl(v), 'Job links must start with http:// or https://.')

export const manualImportSchema = z
  .object({
    companyName: z.string().trim().min(1, 'Enter the company name.').max(160),
    roleTitle: z.string().trim().min(1, 'Enter the role title.').max(160),
    city: shortText(120).optional(),
    subDiscipline: z.union([z.literal(''), z.enum(SUB_DISCIPLINES)]).optional(),
    sourceUrl: optionalHttpUrl.optional(),
    description: z.string().trim().max(50_000, 'That job description is too long.').optional(),
    deadline: z
      .union([
        z.literal(''),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.').refine(isRealDate, 'That date doesn’t exist.')
      ])
      .optional()
  })
  .strict()
  .refine((v) => Boolean(v.sourceUrl) || Boolean(v.description), {
    message: 'Add the job link, paste the job description, or both.',
    path: ['description']
  })

// --- AI response schemas (REQ-DISC-08): validated before anything is saved or shown --

const aiText = (max: number) => z.string().trim().min(1).max(max)
const aiList = (maxItems: number, maxLen = 120) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).default([])
/** Models often write "" or "unknown" instead of null. */
const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v && !/^(n\/?a|none|unknown|null)$/i.test(v) ? v : null))

const requirementSchema = z.object({
  text: aiText(240),
  level: z.enum(['required', 'preferred']).catch('required')
})

export const requirementsResponseSchema = z.object({
  requirements: z.array(requirementSchema).max(25),
  note: nullableText(300)
})
export type RequirementsResponse = z.infer<typeof requirementsResponseSchema>

/** AI: the employer's own listing for each posting found on a job board. */
export const employerLinksResponseSchema = z.object({
  links: z
    .array(z.object({ index: z.number().int().min(1).max(50), url: nullableText(2000) }))
    .max(50)
})

export const discoveryResponseSchema = z.object({
  results: z
    .array(
      z.object({
        companyName: aiText(160),
        roleTitle: aiText(160),
        city: nullableText(120),
        subDiscipline: nullableText(80),
        listingType: z.enum(['active_posting', 'target_firm']),
        sourceUrl: nullableText(2000),
        description: aiText(1200),
        deadline: nullableText(40),
        requirements: z.array(requirementSchema).max(12).default([])
      })
    )
    .max(40)
})
export type DiscoveryResponse = z.infer<typeof discoveryResponseSchema>

export const dossierResponseSchema = z.object({
  overview: aiText(2000),
  website: nullableText(500),
  officeLocations: aiList(30),
  specialties: aiList(20),
  technicalSkills: aiList(40, 80),
  projects: z
    .array(
      z.object({
        name: aiText(200),
        location: nullableText(160),
        summary: aiText(800),
        sourceUrl: aiText(2000)
      })
    )
    .max(6),
  noProjectsReason: nullableText(400)
})
export type DossierResponse = z.infer<typeof dossierResponseSchema>

export const fitCheckResponseSchema = z.object({
  matchLevel: z.enum(['Strong', 'Moderate', 'Stretch']),
  summary: aiText(800),
  strengths: z.array(z.string().trim().min(1).max(300)).max(10),
  missingKeywords: aiList(15, 120),
  suggestions: z.array(z.string().trim().min(1).max(400)).min(2).max(3)
})
export type FitCheckResponse = z.infer<typeof fitCheckResponseSchema>

// --- Application Tracker (Milestone 5) ---------------------------------------------

export const opportunityPatchSchema = z
  .object({
    status: z.enum(OPPORTUNITY_STATUSES),
    deadline: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.')
      .refine(isRealDate, 'That date doesn’t exist.')
      .nullable(),
    notes: z.string().max(5000, 'Notes can be up to 5,000 characters.'),
    /** A number sets the stars as the student's own; null clears them. */
    stars: z.number().int().min(1).max(5).nullable(),
    resumeSent: z
      .object({
        label: z.string().trim().min(1, 'Name the file you sent.').max(200),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDate, 'That date doesn’t exist.').nullable(),
        note: z.string().max(1000)
      })
      .strict()
      .nullable(),
    /** Ticks one tailoring tip on or off. */
    tailoringItem: z.object({ id: z.string().min(1).max(64), done: z.boolean() }).strict()
  })
  .partial()
  .strict()

// --- Cover Letter Workshop (Milestone 4) -------------------------------------------

export const MAX_LETTER_CHARS = 20_000

export const saveLetterSchema = z
  .object({
    opportunityId: opportunityIdSchema,
    content: z.string().max(MAX_LETTER_CHARS, 'That cover letter is too long to save.'),
    suggestionStatuses: z
      .array(z.object({ id: z.string().min(1).max(64), status: z.enum(['pending', 'applied', 'dismissed']) }).strict())
      .max(50)
      .optional()
  })
  .strict()

export const exportFormatSchema = z.enum(['docx', 'pdf'])

/** AI: the rough first draft (REQ-CL-02). */
export const draftResponseSchema = z.object({
  letter: z.string().trim().min(200, 'The letter is too short.').max(8000)
})

/** AI: categorized edit suggestions (REQ-CL-03). */
export const reviewResponseSchema = z.object({
  suggestions: z
    .array(
      z.object({
        category: z.enum(SUGGESTION_CATEGORIES),
        original: z.string().min(1).max(1500),
        replacement: z.string().max(2000),
        rationale: z.string().trim().min(1).max(500)
      })
    )
    .max(12)
})

/** AI: suggested resume changes (REQ-RES-06, REQ-RES-11). */
export const resumeChangesSchema = z.object({
  changes: z
    .array(
      z.object({
        kind: z.enum(RESUME_CHANGE_KINDS),
        original: z.string().transform((v) => v.trim().slice(0, 1500)).pipe(z.string().min(1)),
        change: z.string().transform((v) => v.trim().slice(0, 1500)),
        reason: z.string().transform((v) => v.trim().slice(0, 500)).pipe(z.string().min(1)),
        pattern: z
          .string()
          .transform((v) => v.trim().slice(0, 300))
          .optional()
      })
    )
    .transform((list) => list.slice(0, 12))
})

export const improveResumeSchema = z
  .object({
    target: z.string().trim().min(1).max(80),
    opportunityIds: z.array(z.string().min(1).max(64)).min(1, 'Pick at least one posting.').max(4, 'Pick up to 4 postings.')
  })
  .strict()

export const resumeItemStatusSchema = z.enum(['suggested', 'todo', 'done', 'dismissed'])

/** Trims a model's string to `max` characters instead of failing the whole answer over a wordy field. */
const clipped = (max: number) => z.string().transform((v) => v.trim().slice(0, max))

/** AI: every factual claim in a letter and where it comes from (REQ-CLG-19). */
export const claimTraceSchema = z.object({
  claims: z
    .array(
      z.object({
        claim: clipped(600).pipe(z.string().min(1)),
        source: z.enum(['resume', 'student', 'posting', 'dossier', 'none']),
        evidence: clipped(600).default('')
      })
    )
    // A dense letter can have many claims; keep them all rather than failing the check.
    .transform((list) => list.slice(0, 80))
})

/** AI: the independent critic's rubric scores (REQ-CLG-19a, REQ-CLG-20). */
export const criticSchema = z.object({
  criteria: z
    .array(
      z.object({
        criterion: z.enum(RUBRIC_CRITERIA),
        score: z.number().int().min(1).max(4),
        reason: clipped(600).pipe(z.string().min(1)),
        quote: clipped(1200).optional(),
        fix: clipped(800).optional()
      })
    )
    .length(4)
    .refine((list) => new Set(list.map((c) => c.criterion)).size === 4, 'Score each of the four criteria exactly once.')
})

/** YYYY-MM-DD that names a real calendar day (rejects 2027-02-30, which Date would roll over). */
export function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

export function isHttpUrl(value: string): boolean {
  const u = safeUrl(value)
  return u !== null && (u.protocol === 'https:' || u.protocol === 'http:')
}

function safeUrl(value: string): URL | null {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

/** REQ-CLG-18a: the student's editable banned-phrase list. */
export const bannedPhrasesSchema = z
  .array(z.object({ phrase: z.string().trim().max(120), better: z.string().trim().max(300) }).strict())
  .max(100, 'You can keep up to 100 banned phrases.')
