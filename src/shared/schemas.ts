import { z } from 'zod'
import { AI_PROVIDERS, SUB_DISCIPLINES } from './types'

// Validation for everything that crosses the IPC boundary into Main.
// AI response schemas (firms, dossiers, fit checks, suggestions) are added in later milestones.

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

export const userProfilePatchSchema = z
  .object({
    fullName: shortText(120),
    email: z.union([z.literal(''), z.string().trim().email('That email address doesn’t look right.').max(200)]),
    phone: shortText(40),
    university: shortText(160),
    graduationYear: z.union([z.literal(''), z.string().trim().regex(/^(19|20)\d{2}$/, 'Use a four-digit year.')]),
    targetCities: z.array(targetCitySchema).max(25, 'You can save up to 25 locations.'),
    subDisciplines: z.array(z.enum(SUB_DISCIPLINES)).max(SUB_DISCIPLINES.length),
    skills: z.array(z.string().trim().min(1).max(60)).max(100, 'You can save up to 100 skills.')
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

function safeUrl(value: string): URL | null {
  try {
    return new URL(value)
  } catch {
    return null
  }
}
