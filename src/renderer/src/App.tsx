import * as React from 'react'
import {
  Briefcase,
  FileText,
  HardHat,
  KanbanSquare,
  Search,
  Settings as SettingsIcon,
  TriangleAlert,
  UserRound,
  type LucideIcon
} from 'lucide-react'
import { useApp } from '@/app-context'
import { cn } from '@/lib/utils'
import { providerMeta } from '@/lib/providers'
import { Button } from '@/components/ui/button'
import { Badge, Card } from '@/components/ui/primitives'
import { Onboarding } from '@/views/Onboarding'
import { SettingsView } from '@/views/Settings'
import { ProfileView } from '@/views/Profile'
import { DiscoverView } from '@/views/Discover'
import { WorkshopView } from '@/views/Workshop'
import { TrackerView } from '@/views/Tracker'

type ViewId = 'discover' | 'tracker' | 'workshop' | 'profile' | 'settings'

// Ordered like the student's workflow: set up the profile, find internships, track them, write
// letters. Settings is one-time setup, so it sits apart at the bottom (see `divider`).
const NAV: { id: ViewId; label: string; icon: LucideIcon; blurb: string; milestone: string; divider?: boolean }[] = [
  { id: 'profile', label: 'Profile', icon: UserRound, blurb: 'Upload your Master Resume and set target cities and sub-disciplines.', milestone: 'Profile & Documents' },
  { id: 'discover', label: 'Find Internships', icon: Search, blurb: 'Find Summer 2027 postings and target firms, or import from Handshake.', milestone: 'Discovery & Firm Dossiers' },
  { id: 'tracker', label: 'My Applications', icon: KanbanSquare, blurb: 'Track every application on a Kanban board or sortable table.', milestone: 'Application Tracker' },
  { id: 'workshop', label: 'Cover Letters', icon: FileText, blurb: 'Draft, review, and export tailored cover letters.', milestone: 'Cover Letter Workshop' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, blurb: '', milestone: '', divider: true }
]

export function App() {
  const { aiConfig } = useApp()
  const [skippedOnboarding, setSkippedOnboarding] = React.useState(false)
  const [view, setView] = React.useState<ViewId>('discover')
  /** Opportunity to open when jumping into the Cover Letter Workshop. */
  const [letterFor, setLetterFor] = React.useState<string | null>(null)
  const mainRef = React.useRef<HTMLElement>(null)
  /** null until checked. Without a resume the app opens on Profile and tags it "Start here". */
  const [hasResume, setHasResume] = React.useState<boolean | null>(null)
  const openedOnce = React.useRef(false)

  const checkResume = React.useCallback(() => {
    window.api.documents
      .list()
      .then((res) => {
        if (!res.ok) return
        const found = res.data.some((d) => d.type === 'master_resume')
        setHasResume(found)
        if (!openedOnce.current) {
          openedOnce.current = true
          if (!found) setView('profile')
        }
      })
      .catch(() => {})
  }, [])

  React.useEffect(() => checkResume(), [checkResume])

  if (!aiConfig.isReady && !skippedOnboarding) {
    return <Onboarding onSkip={() => setSkippedOnboarding(true)} />
  }

  const go = (id: ViewId, opportunityId?: string) => {
    if (opportunityId) setLetterFor(opportunityId)
    setView(id)
    checkResume()
    // Move focus into the new view so keyboard users don't have to tab back through the nav.
    requestAnimationFrame(() => mainRef.current?.focus())
  }

  const current = NAV.find((n) => n.id === view) ?? NAV[0]
  const active = aiConfig.activeProvider ? providerMeta(aiConfig.activeProvider) : null

  return (
    <div className="flex h-full">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface">
        <div className="flex items-center gap-2 px-5 py-5 text-base font-semibold">
          <HardHat aria-hidden="true" className="size-5 text-primary" />
          CivilIntern
        </div>
        <nav aria-label="Main" className="flex-1 px-3">
          <ul className="space-y-1">
            {NAV.map(({ id, label, icon: Icon, divider }) => (
              <li key={id} className={divider ? 'mt-3 border-t border-border pt-3' : undefined}>
                <button
                  type="button"
                  onClick={() => go(id)}
                  aria-current={view === id ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    view === id && 'bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft hover:text-primary-soft-foreground'
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                  {id === 'profile' && hasResume === false && (
                    <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      Start here
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-border p-4 text-xs">
          {active && aiConfig.isReady ? (
            <p className="text-muted-foreground">
              AI: <span className="font-medium text-foreground">{active.name}</span>
            </p>
          ) : (
            <Button variant="link" size="sm" onClick={() => go('settings')} className="text-xs">
              <TriangleAlert aria-hidden="true" /> Set up an AI provider
            </Button>
          )}
        </div>
      </aside>

      <main id="main" ref={mainRef} tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto focus-visible:outline-none">
        <div
          className={cn(
            'mx-auto px-8 py-10',
            view === 'tracker' ? 'max-w-none' : view === 'workshop' ? 'max-w-7xl' : 'max-w-5xl'
          )}
        >
          {view === 'settings' ? (
            <SettingsView />
          ) : view === 'profile' ? (
            <ProfileView onResumeChange={checkResume} />
          ) : view === 'discover' ? (
            <DiscoverView onNavigate={go} onWriteLetter={(id) => go('workshop', id)} />
          ) : view === 'tracker' ? (
            <TrackerView onNavigate={go} onWriteLetter={(id) => go('workshop', id)} />
          ) : view === 'workshop' ? (
            <WorkshopView key={letterFor ?? 'none'} initialOpportunityId={letterFor} onNavigate={go} />
          ) : (
            <ComingSoon title={current.label} blurb={current.blurb} milestone={current.milestone} />
          )}
        </div>
      </main>
    </div>
  )
}

function ComingSoon({ title, blurb, milestone }: { title: string; blurb: string; milestone: string }) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{blurb}</p>
      </header>
      <Card className="flex flex-col items-start gap-3">
        <Badge tone="info">
          <Briefcase aria-hidden="true" /> Coming in a later milestone
        </Badge>
        <p className="text-sm text-muted-foreground">
          {milestone} isn’t built yet. It’s coming in a later milestone.
        </p>
      </Card>
    </div>
  )
}
