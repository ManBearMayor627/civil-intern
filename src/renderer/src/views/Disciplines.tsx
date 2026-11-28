import * as React from 'react'
import { Check, Plus } from 'lucide-react'
import { SUB_DISCIPLINES, type SubDiscipline, type UserProfile } from '@shared/types'
import { call, errorMessage } from '@/lib/api'
import { DISCIPLINE_GUIDE } from '@/lib/disciplines'
import { Button } from '@/components/ui/button'
import { Alert, Card } from '@/components/ui/primitives'
import { useDisciplineStyle } from '@/components/DisciplinePicker'

/**
 * Plain-language guide to each civil sub-discipline: what it is, what an intern actually does,
 * the software they'll hear about, and who hires. Students can add a field to their Profile
 * from here.
 */
export function DisciplinesView() {
  const [profile, setProfile] = React.useState<UserProfile | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [style] = useDisciplineStyle()

  React.useEffect(() => {
    call(window.api.profile.get())
      .then(setProfile)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  /** Counts toggles so a slow reply can't overwrite a newer choice. */
  const latest = React.useRef(0)

  const toggle = async (d: SubDiscipline) => {
    if (!profile) return
    const before = profile
    const on = !profile.subDisciplines.includes(d)
    const subDisciplines = on ? [...profile.subDisciplines, d] : profile.subDisciplines.filter((x) => x !== d)
    const request = ++latest.current
    setError(null)
    setProfile({ ...profile, subDisciplines })
    try {
      const saved = await call(window.api.profile.update({ subDisciplines }))
      if (request === latest.current) setProfile(saved)
    } catch (err) {
      if (request !== latest.current) return
      setProfile(before) // the change wasn't saved, so don't show it as saved
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-[2rem] leading-tight font-bold tracking-tight">Sub-disciplines</h1>
        <p className="max-w-3xl text-muted-foreground">
          Civil engineering covers a lot of ground. Here’s what each area involves and what you’d actually do as an
          intern. Add the ones that interest you to your Profile and Find Internships will search for them.
        </p>
        <nav aria-label="Jump to a sub-discipline" className="flex flex-wrap gap-2 pt-2">
          {SUB_DISCIPLINES.map((d) => (
            <a
              key={d}
              href={`#field-${slug(d)}`}
              className="rounded-full border border-border bg-surface px-3 py-1 font-display text-sm font-medium text-foreground hover:border-primary hover:text-primary"
            >
              {d}
            </a>
          ))}
        </nav>
      </header>

      {error && (
        <Alert tone="danger">
          <span>{error}</span>
        </Alert>
      )}

      {SUB_DISCIPLINES.map((d) => {
        const g = DISCIPLINE_GUIDE[d]
        const inProfile = profile?.subDisciplines.includes(d) ?? false
        return (
          <Card key={d} id={`field-${slug(d)}`} aria-labelledby={`field-${slug(d)}-h`} className="scroll-mt-6">
            <div className={style === 'pictures' ? 'grid gap-6 md:grid-cols-[14rem_1fr]' : undefined}>
              {style === 'pictures' && <img src={g.image} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />}
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 id={`field-${slug(d)}-h`} className="text-2xl font-bold tracking-tight">
                      {d}
                    </h2>
                    <p className="font-display text-lg text-primary">{g.tagline}</p>
                  </div>
                  <Button
                    variant={inProfile ? 'secondary' : 'primary'}
                    size="sm"
                    disabled={!profile}
                    aria-pressed={inProfile}
                    onClick={() => void toggle(d)}
                  >
                    {inProfile ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                    {inProfile ? 'In my Profile' : 'Add to my Profile'}
                  </Button>
                </div>
                <p className="leading-relaxed">{g.whatItIs}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 border-t border-border pt-5 md:grid-cols-2">
              <section>
                <h3 className="mb-2 text-base font-semibold uppercase tracking-wide text-muted-foreground">
                  What you’d do as an intern
                </h3>
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                  {g.internWork.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </section>
              <div className="space-y-5">
                <section>
                  <h3 className="mb-2 text-base font-semibold uppercase tracking-wide text-muted-foreground">
                    Software stack
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {g.software.map((s) => (
                      <li key={s} className="rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary-soft-foreground">
                        {s}
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h3 className="mb-1 text-base font-semibold uppercase tracking-wide text-muted-foreground">
                    Good fit if
                  </h3>
                  <p className="text-sm leading-relaxed">{g.goodFitIf}</p>
                </section>
                <section>
                  <h3 className="mb-1 text-base font-semibold uppercase tracking-wide text-muted-foreground">Who hires</h3>
                  <p className="text-sm leading-relaxed">{g.employers}</p>
                </section>
              </div>
            </div>
          </Card>
        )
      })}
    </div>
  )
}

const slug = (d: string) => d.toLowerCase().replace(/[^a-z0-9]+/g, '-')
