import * as React from 'react'
import type { AIConfigSnapshot, AppSettings } from '@shared/types'
import { call, errorMessage } from '@/lib/api'
import { SimpleAlertDialog } from '@/components/ui/radix'

interface AppContextValue {
  settings: AppSettings
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  aiConfig: AIConfigSnapshot
  setAiConfig: (cfg: AIConfigSnapshot) => void
  /** Opens a URL in the OS browser after validation, or shows the invalid-link warning. */
  openLink: (url: string) => Promise<void>
}

const AppContext = React.createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = React.useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

/** Applies theme + text scale to <html> (REQ-A11Y-04). */
function useApplyAppearance(settings: AppSettings | null): void {
  React.useEffect(() => {
    if (!settings) return
    const root = document.documentElement
    root.dataset.textScale = String(settings.textScale)
    root.dataset.accent = settings.accent
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      root.classList.toggle('dark', dark)
    }
    apply()
    if (settings.theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings])
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<AppSettings | null>(null)
  const [aiConfig, setAiConfig] = React.useState<AIConfigSnapshot | null>(null)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [blockedLink, setBlockedLink] = React.useState<{ url: string; reason: string } | null>(null)

  useApplyAppearance(settings)

  React.useEffect(() => {
    Promise.all([call(window.api.settings.get()), call(window.api.ai.getConfig())])
      .then(([s, ai]) => {
        setSettings(s)
        setAiConfig(ai)
      })
      .catch((err) => setLoadError(errorMessage(err)))
  }, [])

  const updateSettings = React.useCallback(async (patch: Partial<AppSettings>) => {
    // Optimistic so the change is visible immediately; the saved value wins.
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))
    setSettings(await call(window.api.settings.update(patch)))
  }, [])

  const openLink = React.useCallback(async (url: string) => {
    try {
      const res = await call(window.api.links.openExternal(url))
      if (!res.opened) setBlockedLink({ url, reason: res.reason ?? 'This link is not allowed.' })
    } catch (err) {
      setBlockedLink({ url, reason: errorMessage(err) })
    }
  }, [])

  if (loadError) {
    return (
      <main className="grid h-full place-items-center p-8">
        <p role="alert" className="max-w-md text-center text-danger">
          CivilIntern couldn’t load its local data: {loadError}
        </p>
      </main>
    )
  }
  if (!settings || !aiConfig) {
    return (
      <main className="grid h-full place-items-center" aria-busy="true">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </main>
    )
  }

  return (
    <AppContext.Provider value={{ settings, updateSettings, aiConfig, setAiConfig, openLink }}>
      {children}
      <SimpleAlertDialog
        open={blockedLink !== null}
        onOpenChange={(o) => !o && setBlockedLink(null)}
        title="Link blocked"
        description={blockedLink?.reason ?? ''}
      >
        {blockedLink && (
          <p className="mt-3 break-all rounded-md bg-surface-2 p-2 font-mono text-xs text-foreground">
            {blockedLink.url}
          </p>
        )}
      </SimpleAlertDialog>
    </AppContext.Provider>
  )
}
