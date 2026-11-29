import * as React from 'react'
import { CheckCircle2, CircleDot, Loader2, MapPin, Plus, TriangleAlert, X } from 'lucide-react'
import type { DocumentRecord, DocumentType, TargetCity, UserProfile } from '@shared/types'
import { resumeSkills, type ResumeSkills } from '@shared/letterQuality'
import { call, errorMessage } from '@/lib/api'
import { formatSavedAt, formatTime, parseSqliteUtc } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Alert, Card, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives'
import { DocumentCard } from '@/components/DocumentCard'
import { ImproveResumeCard } from '@/components/ImproveResumeCard'
import { CheckboxField, SelectField } from '@/components/ui/radix'
import { ACADEMIC_STANDINGS, MONTHS, RELOCATION_OPTIONS, describeItems, letterReadiness, type LetterDetails } from '@shared/letters'
import { DisciplinePicker, DisciplineStyleSwitch } from '@/components/DisciplinePicker'

type Editable = Omit<UserProfile, 'updatedAt'>
type ProfilePatch = Partial<Omit<Editable, 'letterDetails'>> & { letterDetails?: Partial<LetterDetails> }
type Section = 'contact' | 'letter' | 'locations' | 'disciplines' | 'skills'
type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'error'; message: string }

const IDLE: SaveState = { kind: 'idle' }


export function ProfileView({ onResumeChange }: { onResumeChange?: (hasResume: boolean) => void } = {}) {
  const [profile, setProfile] = React.useState<UserProfile | null>(null)
  const [docs, setDocs] = React.useState<Record<DocumentType, DocumentRecord | null>>({
    master_resume: null,
    base_cover_letter: null
  })
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [save, setSave] = React.useState<SaveState>(IDLE)
  const [sections, setSections] = React.useState<Record<Section, SaveState>>({
    contact: IDLE,
    locations: IDLE,
    disciplines: IDLE,
    letter: IDLE,
    skills: IDLE
  })

  React.useEffect(() => {
    Promise.all([call(window.api.profile.get()), call(window.api.documents.list())])
      .then(([p, list]) => {
        setProfile(p)
        setDocs({
          master_resume: list.find((d) => d.type === 'master_resume') ?? null,
          base_cover_letter: list.find((d) => d.type === 'base_cover_letter') ?? null
        })
      })
      .catch((err) => setLoadError(errorMessage(err)))
  }, [])

  /** Persists a partial profile immediately (REQ-PROF-03); the server's copy wins. */
  /** Counts saves so only the newest reply updates the screen. */
  const latestSave = React.useRef(0)

  /**
   * Saves a change immediately (REQ-PROF-03) and shows it straight away. Letter details are
   * sent field by field, so one rejected answer can't block the others. IF a save fails,
   * the screen is reloaded from what is actually stored, so it never shows unsaved values.
   */
  const persist = React.useCallback(async (section: Section, patch: ProfilePatch) => {
    const mark = (s: SaveState) => {
      setSave(s)
      setSections((prev) => ({ ...prev, [section]: s }))
    }
    const request = ++latestSave.current
    setProfile((p) =>
      p ? { ...p, ...patch, letterDetails: { ...p.letterDetails, ...patch.letterDetails } } : p
    )
    mark({ kind: 'saving' })
    try {
      const saved = await call(window.api.profile.update(patch))
      if (request === latestSave.current) setProfile(saved)
      mark({ kind: 'saved', at: new Date() })
    } catch (err) {
      mark({ kind: 'error', message: errorMessage(err) })
      call(window.api.profile.get())
        .then((stored) => {
          if (request === latestSave.current) setProfile(stored)
        })
        .catch(() => {})
    }
  }, [])

  if (loadError) return <Alert tone="danger">{loadError}</Alert>
  if (!profile) {
    return (
      <div aria-busy="true" className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-surface-2" />
        <div className="h-40 animate-pulse rounded-xl bg-surface-2" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <header className="sticky top-0 z-10 -mx-4 -mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-background/95 px-4 py-4 backdrop-blur">
        <div>
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight">Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything here is saved automatically to this computer. There’s no Save button to remember.
          </p>
        </div>
        <PageSaveStatus state={save} lastSaved={profile.updatedAt} />
      </header>

      <section aria-label="Documents" className="space-y-6">
        <DocumentCard
          type="master_resume"
          document={docs.master_resume}
          onChange={(d) => {
            setDocs((s) => ({ ...s, master_resume: d }))
            onResumeChange?.(d !== null)
          }}
        />
        <DocumentCard
          type="base_cover_letter"
          document={docs.base_cover_letter}
          onChange={(d) => setDocs((s) => ({ ...s, base_cover_letter: d }))}
        />
      </section>

      <ImproveResumeCard hasResume={!!docs.master_resume?.extractedText.trim()} />

      <ContactCard profile={profile} status={sections.contact} onSave={(patch) => persist('contact', patch)} />
      <LetterDetailsCard
        profile={profile}
        status={sections.letter}
        onSave={(patch) => persist('letter', { letterDetails: patch })}
      />
      <LocationsCard
        cities={profile.targetCities}
        status={sections.locations}
        onSave={(targetCities) => void persist('locations', { targetCities })}
      />

      <Card aria-labelledby="disciplines-heading">
        <SectionHeader
          id="disciplines-heading"
          title="Civil sub-disciplines"
          description="Pick the areas you want internships in. Discovery searches use these. Not sure what each one involves? See the Sub-disciplines page."
          status={sections.disciplines}
        />
        <fieldset className="space-y-3">
          <legend className="sr-only">Civil sub-disciplines</legend>
          <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
            Show as <DisciplineStyleSwitch />
          </div>
          <DisciplinePicker
            selection="multi"
            idPrefix="sub"
            isSelected={(s) => profile.subDisciplines.includes(s)}
            onToggle={(s, on) =>
              void persist('disciplines', {
                subDisciplines: on ? [...profile.subDisciplines, s] : profile.subDisciplines.filter((x) => x !== s)
              })
            }
          />
        </fieldset>
      </Card>

      <ResumeSkillsCard
        resume={docs.master_resume?.extractedText ?? null}
        oldSkills={profile.skills}
        onClearOld={() => void persist('skills', { skills: [] })}
      />
    </div>
  )
}

/** Always-visible status in the sticky page header. */
function PageSaveStatus({ state, lastSaved }: { state: SaveState; lastSaved: string | null }) {
  const last = lastSaved ? parseSqliteUtc(lastSaved) : null
  let icon: React.ReactNode
  let text: string
  let tone = 'border-success/40 bg-success-soft text-foreground'
  if (state.kind === 'saving') {
    icon = <Loader2 aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
    text = 'Saving…'
    tone = 'border-border bg-surface-2 text-foreground'
  } else if (state.kind === 'error') {
    icon = <TriangleAlert aria-hidden="true" className="size-4 text-danger" />
    text = `Not saved: ${state.message}`
    tone = 'border-danger/50 bg-danger-soft text-danger'
  } else if (state.kind === 'saved') {
    icon = <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
    text = `All changes saved · ${formatTime(state.at)}`
  } else {
    icon = <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
    text = last ? `All changes saved · ${formatSavedAt(last)}` : 'All changes saved'
  }
  return (
    <p
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${tone}`}
    >
      {icon}
      <span>{text}</span>
    </p>
  )
}

/** Small per-card indicator so it's obvious which change was just saved. */
function SectionStatus({ state, pending }: { state: SaveState; pending?: string }) {
  if (pending) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
        <CircleDot aria-hidden="true" className="size-3.5" />
        {pending}
      </span>
    )
  }
  switch (state.kind) {
    case 'saving':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          Saving…
        </span>
      )
    case 'saved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <CheckCircle2 aria-hidden="true" className="size-3.5" />
          Saved {formatTime(state.at)}
        </span>
      )
    case 'error':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
          <TriangleAlert aria-hidden="true" className="size-3.5" />
          Not saved
        </span>
      )
    default:
      return null
  }
}

function SectionHeader({
  id,
  title,
  description,
  status,
  pending
}: {
  id: string
  title: string
  description: React.ReactNode
  status: SaveState
  pending?: string
}) {
  return (
    <CardHeader>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <CardTitle id={id}>{title}</CardTitle>
        <SectionStatus state={status} pending={pending} />
      </div>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
  )
}

// --- Contact details: saved when a field loses focus -------------------------------

const CONTACT_FIELDS: { key: keyof Pick<Editable, 'fullName' | 'email' | 'phone' | 'university' | 'graduationYear'>; label: string; type?: string; autoComplete?: string; placeholder?: string }[] = [
  { key: 'fullName', label: 'Full name', autoComplete: 'name' },
  { key: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
  { key: 'university', label: 'University', autoComplete: 'organization' },
  { key: 'graduationYear', label: 'Graduation year', placeholder: 'e.g. 2028' }
]

function ContactCard({
  profile,
  status,
  onSave
}: {
  profile: UserProfile
  status: SaveState
  onSave: (patch: Partial<Editable>) => Promise<void>
}) {
  const [values, setValues] = React.useState(() =>
    Object.fromEntries(CONTACT_FIELDS.map((f) => [f.key, profile[f.key]])) as Record<string, string>
  )
  const isDirty = (key: (typeof CONTACT_FIELDS)[number]['key']) => values[key].trim() !== profile[key]
  const dirty = CONTACT_FIELDS.some((f) => isDirty(f.key))
  const saveField = (key: (typeof CONTACT_FIELDS)[number]['key']) => {
    if (isDirty(key)) void onSave({ [key]: values[key].trim() })
  }
  return (
    <Card aria-labelledby="contact-heading">
      <SectionHeader
        id="contact-heading"
        title="About you"
        description="Used in cover letter headers. Each field saves when you press Enter or move to another field."
        status={status}
        pending={dirty ? 'Editing, saves when you leave the field' : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {CONTACT_FIELDS.map((f) => (
          <div key={f.key} className="space-y-2">
            <Label htmlFor={`contact-${f.key}`}>{f.label}</Label>
            <Input
              id={`contact-${f.key}`}
              type={f.type ?? 'text'}
              autoComplete={f.autoComplete}
              placeholder={f.placeholder}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              onBlur={() => saveField(f.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveField(f.key)
              }}
            />
          </div>
        ))}
      </div>
    </Card>
  )
}

// --- Cover letter details (REQ-CLG-01): standing, availability, logistics -------------

function LetterDetailsCard({
  profile,
  status,
  onSave
}: {
  profile: UserProfile
  status: SaveState
  onSave: (patch: Partial<LetterDetails>) => Promise<void>
}) {
  const d = profile.letterDetails
  const readiness = letterReadiness(profile)
  const id = React.useId()
  const [text, setText] = React.useState({
    homeLocation: d.homeLocation,
    major: d.major,
    gpa: d.gpa,
    signoffName: d.signoffName,
    availableFrom: d.availableFrom,
    availableTo: d.availableTo
  })
  type TextKey = keyof typeof text
  const saveText = (key: TextKey) => {
    if (text[key].trim() !== d[key]) void onSave({ [key]: text[key].trim() })
  }
  const textInput = (key: TextKey, label: string, opts: { placeholder?: string; required?: boolean; hint?: string } = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`${id}-${key}`}>
        {label} {opts.required && <RequiredMark />}
      </Label>
      <Input
        id={`${id}-${key}`}
        placeholder={opts.placeholder}
        value={text[key]}
        aria-describedby={opts.hint ? `${id}-${key}-hint` : undefined}
        onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))}
        onBlur={() => saveText(key)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') saveText(key)
        }}
      />
      {opts.hint && (
        <p id={`${id}-${key}-hint`} className="text-xs text-muted-foreground">
          {opts.hint}
        </p>
      )}
    </div>
  )
  const select = (
    key: 'standing' | 'graduationMonth' | 'relocation' | 'driversLicense' | 'fieldwork',
    label: string,
    options: readonly string[],
    required = false
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`${id}-${key}`}>
        {label} {required && <RequiredMark />}
      </Label>
      <SelectField
        id={`${id}-${key}`}
        value={d[key]}
        placeholder="Choose…"
        noneLabel="Not set"
        options={options}
        onValueChange={(v) => void onSave({ [key]: v } as Partial<LetterDetails>)}
      />
    </div>
  )

  return (
    <Card aria-labelledby="letter-heading">
      <SectionHeader
        id="letter-heading"
        title="Cover letter details"
        description="Used only in cover letters: who you are, when you can work, and the practical details recruiters look for. Fields marked Required must be filled in before the app can draft a letter."
        status={status}
      />
      <div className="mb-5" aria-live="polite">
        {readiness.missing.length === 0 ? (
          <Alert tone="success">
            <CheckCircle2 aria-hidden="true" />
            <span>
              <strong>Ready for cover letters.</strong>
              {readiness.suggested.length > 0 &&
                ` Adding ${readiness.suggested.map((s) => s.field.toLowerCase()).join(', ')} will make them stronger.`}
            </span>
          </Alert>
        ) : (
          <Alert tone="warning">
            <TriangleAlert aria-hidden="true" />
            <span>
              <strong>Needed before drafting a letter:</strong> {describeItems(readiness.missing)}.
            </span>
          </Alert>
        )}
      </div>

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {textInput('major', 'Major', { required: true, placeholder: 'Civil Engineering' })}
          {select('standing', 'Academic standing next summer', ACADEMIC_STANDINGS, true)}
          {select('graduationMonth', 'Graduation month', MONTHS)}
          {textInput('homeLocation', 'Home city and state', { placeholder: 'e.g. Columbus, OH' })}
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">
            Full-time availability <RequiredMark />
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {(['availableFrom', 'availableTo'] as const).map((key) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={`${id}-${key}`}>{key === 'availableFrom' ? 'From' : 'To'}</Label>
                {/* Saved when the field is left, not on every keystroke (typing a year passes
                    through dates like 0020-06-01). */}
                <Input
                  id={`${id}-${key}`}
                  type="date"
                  value={text[key]}
                  onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))}
                  onBlur={() => saveText(key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveText(key)
                  }}
                />
              </div>
            ))}
          </div>
          {text.availableFrom && text.availableTo && text.availableFrom > text.availableTo && (
            <p className="text-sm text-danger">The end date is before the start date.</p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            {textInput('gpa', 'GPA', { placeholder: 'e.g. 3.4 or 3.4 (major 3.6)' })}
            <CheckboxField
              id={`${id}-mentionGpa`}
              label="Mention my GPA in cover letters (only when it’s 3.0 or higher)"
              checked={d.mentionGpa}
              onCheckedChange={(on) => void onSave({ mentionGpa: on })}
            />
          </div>
          {textInput('signoffName', 'Sign letters as', {
            placeholder: profile.fullName || 'Your name',
            hint: 'Leave blank to use your full name.'
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {select('relocation', 'Willing to relocate', RELOCATION_OPTIONS)}
          {select('driversLicense', 'Driver’s license', ['Yes', 'No'])}
          {select('fieldwork', 'Comfortable with fieldwork and site visits', ['Yes', 'No'])}
        </div>
      </div>
    </Card>
  )
}

function RequiredMark() {
  return <span className="ml-1 rounded bg-warning-soft px-1.5 py-0.5 text-[11px] font-semibold text-warning">Required</span>
}

// --- Target cities -----------------------------------------------------------------

function LocationsCard({
  cities,
  status,
  onSave
}: {
  cities: TargetCity[]
  status: SaveState
  onSave: (cities: TargetCity[]) => void
}) {
  const [name, setName] = React.useState('')
  const [radius, setRadius] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const nameRef = React.useRef<HTMLInputElement>(null)

  const add = () => {
    const trimmed = name.trim()
    if (!trimmed) return setError('Enter a city or town.')
    const miles = radius.trim() === '' ? null : Number(radius)
    if (miles !== null && (!Number.isInteger(miles) || miles < 1 || miles > 500)) {
      return setError('Radius must be a whole number from 1 to 500 miles, or blank.')
    }
    if (cities.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      return setError(`${trimmed} is already on your list.`)
    }
    onSave([...cities, { name: trimmed, radiusMiles: miles }])
    setName('')
    setRadius('')
    setError(null)
    nameRef.current?.focus()
  }

  return (
    <Card aria-labelledby="locations-heading">
      <SectionHeader
        id="locations-heading"
        title="Target locations"
        description="Cities or towns where you’d like to work, with an optional search radius. Each one saves as soon as you add it."
        status={status}
        pending={name.trim() ? 'Not added yet, press Add location' : undefined}
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <div className="min-w-56 flex-1 space-y-2">
          <Label htmlFor="city-name">City or town</Label>
          <Input
            ref={nameRef}
            id="city-name"
            placeholder="e.g. Denver, CO"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'city-error' : undefined}
          />
        </div>
        <div className="w-36 space-y-2">
          <Label htmlFor="city-radius">Radius (miles)</Label>
          <Input
            id="city-radius"
            inputMode="numeric"
            placeholder="Optional"
            value={radius}
            onChange={(e) => setRadius(e.target.value.replace(/[^\d]/g, ''))}
          />
        </div>
        <Button type="submit" variant="secondary">
          <Plus aria-hidden="true" /> Add location
        </Button>
      </form>
      {error && (
        <p id="city-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      {cities.length > 0 ? (
        <ul aria-label="Saved locations" className="mt-5 flex flex-wrap gap-2">
          {cities.map((c) => (
            <Chip
              key={c.name}
              label={c.radiusMiles ? `${c.name} · within ${c.radiusMiles} mi` : c.name}
              icon={<MapPin aria-hidden="true" className="size-3.5" />}
              removeLabel={`Remove ${c.name}`}
              onRemove={() => onSave(cities.filter((x) => x !== c))}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No locations yet.</p>
      )}
    </Card>
  )
}

// --- Skills ------------------------------------------------------------------------

const SKILL_GROUPS: { key: keyof ResumeSkills; label: string }[] = [
  { key: 'software', label: 'Software' },
  { key: 'standards', label: 'Codes and standards' },
  { key: 'methods', label: 'Field and lab methods' },
  { key: 'credentials', label: 'Credentials' }
]

/**
 * REQ-SKL-01–04: the skills the Master Resume lists, read-only. The resume is the source of
 * truth, so the old hand-picked list is gone; anything left in it that isn't on the resume is
 * shown once, then cleared.
 */
function ResumeSkillsCard({
  resume,
  oldSkills,
  onClearOld
}: {
  resume: string | null
  oldSkills: string[]
  onClearOld: () => void
}) {
  const skills = React.useMemo(() => (resume ? resumeSkills(resume) : null), [resume])
  const found = skills ? SKILL_GROUPS.flatMap((g) => skills[g.key]) : []
  const lowerResume = resume?.toLowerCase() ?? ''
  const notOnResume = resume ? oldSkills.filter((s) => !lowerResume.includes(s.toLowerCase())) : []

  return (
    <Card aria-labelledby="skills-heading">
      <SectionHeader
        id="skills-heading"
        title="Skills on your resume"
        description="Read from your Master Resume, which is the source of truth for every letter and check. To change these, update your resume and upload it again."
        status={IDLE}
      />
      {!resume ? (
        <p className="text-sm text-muted-foreground">Upload your Master Resume to see the skills it lists.</p>
      ) : found.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          We didn’t find any skills we recognize. Check that your resume has a skills section with software names.
        </p>
      ) : (
        <div className="space-y-4">
          {SKILL_GROUPS.filter((g) => skills && skills[g.key].length > 0).map((g) => (
            <div key={g.key} className="space-y-2">
              <h3 id={`skills-${g.key}`} className="text-sm font-medium">
                {g.label}
              </h3>
              <ul aria-labelledby={`skills-${g.key}`} className="flex flex-wrap gap-2">
                {skills?.[g.key].map((s) => (
                  <li key={s} className="rounded-full bg-primary-soft px-3 py-1 text-sm text-primary-soft-foreground">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Only names CivilIntern recognizes are listed. Something missing? It still counts in your letters if it’s on your resume.
          </p>
        </div>
      )}
      {notOnResume.length > 0 && (
        <Alert tone="warning" className="mt-4">
          <TriangleAlert aria-hidden="true" />
          <div className="flex-1 space-y-2">
            <p>
              <strong>Not on your resume:</strong> {notOnResume.join(', ')}. You added these to your skills list before. Skills
              now come from your resume, so add them there if they’re real.
            </p>
            <Button size="sm" variant="secondary" onClick={onClearOld}>
              Got it
            </Button>
          </div>
        </Alert>
      )}
    </Card>
  )
}

function Chip({
  label,
  icon,
  removeLabel,
  onRemove
}: {
  label: string
  icon?: React.ReactNode
  removeLabel: string
  onRemove: () => void
}) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft py-1 pl-3 pr-1 text-sm text-primary-soft-foreground">
      {icon}
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="rounded-full p-1 hover:bg-background/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </li>
  )
}
