import * as React from 'react'
import { BookOpen, CheckCircle2, Circle } from 'lucide-react'
import type { AIProviderId, TextScale, ThemePreference } from '@shared/types'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { PROVIDERS } from '@/lib/providers'
import { RadioCards, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix'
import { Alert, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives'
import { ProviderForm } from '@/components/ProviderForm'
import { Button } from '@/components/ui/button'
import { TaskModelsCard } from '@/components/TaskModelsCard'
import { BannedPhrasesCard } from '@/components/BannedPhrasesCard'
import { ExternalLink } from '@/components/ExternalLink'
import { getIntroMode, setIntroMode, type IntroMode } from '@/components/Splash'

export function SettingsView({ onOpenSetupGuide }: { onOpenSetupGuide?: () => void } = {}) {
  const { settings, updateSettings, aiConfig } = useApp()
  const [tab, setTab] = React.useState<AIProviderId>(aiConfig.activeProvider ?? 'anthropic')
  const [error, setError] = React.useState<string | null>(null)
  const [intro, setIntro] = React.useState<IntroMode>(getIntroMode)
  const [info, setInfo] = React.useState<{ version: string; dbPath: string } | null>(null)

  React.useEffect(() => {
    call(window.api.app.info()).then(setInfo).catch(() => setInfo(null))
  }, [])

  const change = async (fn: () => Promise<void>) => {
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[2rem] leading-tight font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Changes apply immediately and are saved on this computer.</p>
      </header>

      {error && <Alert tone="danger">{error}</Alert>}

      <Card aria-labelledby="appearance-heading">
        <CardHeader>
          <CardTitle id="appearance-heading">Appearance</CardTitle>
          <CardDescription>Theme and text size for the whole app.</CardDescription>
        </CardHeader>
        <div className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Theme</legend>
            <RadioCards<ThemePreference>
              ariaLabel="Theme"
              value={settings.theme}
              onValueChange={(theme) => void change(() => updateSettings({ theme }))}
              className="sm:grid-cols-3"
              options={[
                { value: 'light', label: 'Sandstone', description: 'Light' },
                { value: 'dark', label: 'Asphalt', description: 'Dark' },
                { value: 'system', label: 'System', description: 'Match your OS setting' }
              ]}
            />
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Launch intro</legend>
            <RadioCards<IntroMode>
              ariaLabel="Launch intro"
              value={intro}
              onValueChange={(v) => {
                setIntroMode(v)
                setIntro(v)
              }}
              className="sm:grid-cols-3"
              options={[
                { value: 'sound', label: 'With sound', description: 'Bridge animation and sound effects' },
                { value: 'silent', label: 'Silent', description: 'Animation only' },
                { value: 'off', label: 'Off', description: 'Open straight to the app' }
              ]}
            />
            <p className="text-xs text-muted-foreground">
              Plays for about 10 seconds when CivilIntern opens. Press any key to skip. If Windows is set to reduce animations,
              it shows as a still title card instead.
            </p>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Text size</legend>
            <RadioCards<`${TextScale}`>
              ariaLabel="Text size"
              value={`${settings.textScale}`}
              onValueChange={(v) => void change(() => updateSettings({ textScale: Number(v) as TextScale }))}
              className="sm:grid-cols-3"
              options={[
                { value: '100', label: '100%', description: 'Default' },
                { value: '115', label: '115%' },
                { value: '125', label: '125%' }
              ]}
            />
          </fieldset>
        </div>
      </Card>

      <Card aria-labelledby="ai-heading">
        <CardHeader>
          <CardTitle id="ai-heading">AI providers</CardTitle>
          <CardDescription>
            Save a key for each provider you want to use. Keys are stored separately, so you can switch without
            re-entering them. Choose which one CivilIntern uses under <strong>Your AI provider and models</strong> below.
          </CardDescription>
          {onOpenSetupGuide && (
            <div className="pt-2">
              <Button variant="accent" onClick={onOpenSetupGuide}>
                <BookOpen aria-hidden="true" /> Open setup guide
              </Button>
            </div>
          )}
        </CardHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as AIProviderId)}>
          <TabsList aria-label="Provider to configure">
            {PROVIDERS.map((p) => {
              const s = aiConfig.providers.find((x) => x.provider === p.id)
              return (
                <TabsTrigger key={p.id} value={p.id}>
                  {s?.verifiedAt ? (
                    <CheckCircle2 aria-label="verified" className="size-4 text-success" />
                  ) : (
                    <Circle aria-hidden="true" className="size-4" />
                  )}
                  {p.name}
                </TabsTrigger>
              )
            })}
          </TabsList>
          {PROVIDERS.map((p) => (
            <TabsContent key={p.id} value={p.id} className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
              <div className="rounded-lg border border-border bg-background p-4 text-sm leading-relaxed">
                <h3 className="mb-2 font-medium">How to get a key</h3>
                {p.instructions}
              </div>
              <ProviderForm provider={p.id} showRemove />
            </TabsContent>
          ))}
        </Tabs>
      </Card>

      <TaskModelsCard />

      <BannedPhrasesCard />

      <Card aria-labelledby="about-heading">
        <CardHeader>
          <CardTitle id="about-heading">About</CardTitle>
        </CardHeader>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted-foreground">Version</dt>
          <dd>{info?.version ?? '—'}</dd>
          <dt className="text-muted-foreground">Local database</dt>
          <dd className="break-all font-mono text-xs">{info?.dbPath ?? '—'}</dd>
          <dt className="text-muted-foreground">Link safety check</dt>
          <dd className="flex flex-wrap gap-4">
            <ExternalLink href="https://www.asce.org/">ASCE (valid link)</ExternalLink>
            <ExternalLink href="file:///C:/Windows/System32">Blocked link demo</ExternalLink>
          </dd>
        </dl>
      </Card>
    </div>
  )
}
