import * as React from 'react'
import { CheckCircle2, Circle } from 'lucide-react'
import type { Accent, AIProviderId, TextScale, ThemePreference } from '@shared/types'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { PROVIDERS, providerMeta } from '@/lib/providers'
import { RadioCards, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix'
import { Alert, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives'
import { ProviderForm } from '@/components/ProviderForm'
import { ExternalLink } from '@/components/ExternalLink'

/** Accent swatches; the colours match the --primary tokens in index.css for each theme. */
const ACCENT_OPTIONS: { value: Accent; label: string; light: string; dark: string }[] = [
  { value: 'pine', label: 'Pine', light: '#1b5b46', dark: '#5ee0b5' },
  { value: 'glacier', label: 'Glacier', light: '#1d5c8c', dark: '#7cc4f2' },
  { value: 'aurora', label: 'Aurora', light: '#5b47b0', dark: '#b7a3f5' },
  { value: 'ember', label: 'Ember', light: '#9a4a12', dark: '#f2b270' },
  { value: 'rose', label: 'Rose', light: '#a32e57', dark: '#f29bb4' }
]

export function SettingsView() {
  const { settings, updateSettings, aiConfig, setAiConfig } = useApp()
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [tab, setTab] = React.useState<AIProviderId>(aiConfig.activeProvider ?? 'anthropic')
  const [error, setError] = React.useState<string | null>(null)
  const [info, setInfo] = React.useState<{ version: string; dbPath: string } | null>(null)

  React.useEffect(() => {
    call(window.api.app.info()).then(setInfo).catch(() => setInfo(null))
  }, [])

  const configured = aiConfig.providers.filter((p) => p.hasKey)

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
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Changes apply immediately and are saved on this computer.</p>
      </header>

      {error && <Alert tone="danger">{error}</Alert>}

      <Card aria-labelledby="appearance-heading">
        <CardHeader>
          <CardTitle id="appearance-heading">Appearance</CardTitle>
          <CardDescription>Theme, accent color and text size for the whole app.</CardDescription>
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
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System', description: 'Match your OS setting' }
              ]}
            />
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Accent color</legend>
            <RadioCards<Accent>
              ariaLabel="Accent color"
              value={settings.accent}
              onValueChange={(accent) => void change(() => updateSettings({ accent }))}
              className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
              options={ACCENT_OPTIONS.map((a) => ({
                value: a.value,
                label: (
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 rounded-full border border-border-strong"
                      style={{ backgroundColor: isDark ? a.dark : a.light }}
                    />
                    {a.label}
                  </span>
                ),
                description: a.value === 'pine' ? 'Default' : undefined
              }))}
            />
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
            Keys are stored separately per provider, so you can switch without re-entering them.
          </CardDescription>
        </CardHeader>

        <fieldset className="mb-8 space-y-3">
          <legend className="text-sm font-medium">Active provider</legend>
          {configured.length === 0 ? (
            <p className="text-sm text-muted-foreground">Save a key below to choose an active provider.</p>
          ) : (
            <RadioCards<AIProviderId>
              ariaLabel="Active provider"
              value={aiConfig.activeProvider ?? undefined}
              onValueChange={(p) =>
                void change(async () => setAiConfig(await call(window.api.ai.setActiveProvider(p))))
              }
              className="sm:grid-cols-2"
              options={configured.map((p) => ({
                value: p.provider,
                label: providerMeta(p.provider).name,
                description: `${p.model}${p.verifiedAt ? '' : ' · not verified'}`
              }))}
            />
          )}
        </fieldset>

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
              <div className="rounded-2xl border border-border bg-surface-2 p-4 text-sm leading-relaxed">
                <h3 className="mb-2 font-medium">How to get a key</h3>
                {p.instructions}
              </div>
              <ProviderForm provider={p.id} showRemove />
            </TabsContent>
          ))}
        </Tabs>
      </Card>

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
