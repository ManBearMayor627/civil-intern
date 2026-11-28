import * as React from 'react'
import { CheckCircle2, KeyRound, Loader2, Trash2, TriangleAlert } from 'lucide-react'
import type { AIProviderId, ProviderInput } from '@shared/types'
import { DEFAULT_TASK_MODELS, isModelFamily } from '@shared/models'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { guessKeyProvider, providerMeta } from '@/lib/providers'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Input, Label } from '@/components/ui/primitives'

type TestState =
  | { kind: 'idle' }
  | { kind: 'testing' }
  | { kind: 'success'; latencyMs: number; model: string }
  | { kind: 'error'; message: string }

/**
 * Key + model entry for one provider, with Test Connection and Save.
 * The key typed here goes to Main once; Main never sends any key back.
 */
export function ProviderForm({
  provider,
  saveLabel = 'Save',
  onSaved,
  showRemove = false
}: {
  provider: AIProviderId
  saveLabel?: string
  onSaved?: () => void
  showRemove?: boolean
}) {
  const { aiConfig, setAiConfig } = useApp()
  const status = aiConfig.providers.find((p) => p.provider === provider)
  const meta = providerMeta(provider)
  const id = React.useId()

  const [apiKey, setApiKey] = React.useState('')
  // Built-in providers check the key with the current recommended low-cost model, never an older
  // saved one that may have been retired; real work uses the per-task models.
  const [model, setModel] = React.useState(
    isModelFamily(provider) ? DEFAULT_TASK_MODELS[provider].extraction : (status?.model ?? '')
  )
  const [baseURL, setBaseURL] = React.useState(status?.baseURL ?? '')
  const [test, setTest] = React.useState<TestState>({ kind: 'idle' })
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState<string | null>(null)
  const [savedNote, setSavedNote] = React.useState<string | null>(null)

  const hasStoredKey = Boolean(status?.hasKey)
  const canSubmit = (apiKey.trim().length > 0 || hasStoredKey) && model.trim().length > 0 &&
    (provider !== 'custom' || baseURL.trim().length > 0)

  const buildInput = (): ProviderInput => ({
    provider,
    apiKey: apiKey.trim() || undefined,
    model: model.trim(),
    baseURL: provider === 'custom' ? baseURL.trim() : null
  })

  const resetFeedback = () => {
    setTest({ kind: 'idle' })
    setSaveError(null)
    setSavedNote(null)
  }

  const runTest = async () => {
    setTest({ kind: 'testing' })
    setSaveError(null)
    setSavedNote(null)
    try {
      const res = await call(window.api.ai.testConnection(buildInput()))
      setTest({ kind: 'success', latencyMs: res.latencyMs, model: res.model })
      setAiConfig(await call(window.api.ai.getConfig()))
    } catch (err) {
      setTest({ kind: 'error', message: errorMessage(err) })
    }
  }

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const cfg = await call(window.api.ai.saveProvider(buildInput()))
      setAiConfig(cfg)
      setApiKey('')
      const saved = cfg.providers.find((p) => p.provider === provider)
      setSavedNote(saved?.verifiedAt ? 'Saved and verified.' : 'Saved. Run Test Connection to verify it.')
      onSaved?.()
    } catch (err) {
      setSaveError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    resetFeedback()
    try {
      setAiConfig(await call(window.api.ai.removeKey(provider)))
      setSavedNote('Key removed.')
    } catch (err) {
      setSaveError(errorMessage(err))
    }
  }

  return (
    <form
      className="space-y-5"
      aria-label={`${meta.name} connection`}
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !saving) void save()
      }}
    >
      {!aiConfig.encryptionAvailable && (
        <Alert tone="danger">
          <TriangleAlert aria-hidden="true" />
          <span>Your operating system’s secure storage isn’t available, so CivilIntern can’t save API keys safely.</span>
        </Alert>
      )}

      {provider === 'custom' && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-url`}>Base URL</Label>
          <Input
            id={`${id}-url`}
            inputMode="url"
            placeholder="http://localhost:11434/v1"
            value={baseURL}
            onChange={(e) => {
              setBaseURL(e.target.value)
              resetFeedback()
            }}
            required
          />
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`${id}-key`}>API key</Label>
          {hasStoredKey && (
            <Badge tone={status?.verifiedAt ? 'success' : 'warning'}>
              <KeyRound aria-hidden="true" />
              Saved{status?.keyHint ? ` ••••${status.keyHint}` : ''}
              {status?.verifiedAt ? ' · verified' : ' · not verified'}
            </Badge>
          )}
        </div>
        <Input
          id={`${id}-key`}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasStoredKey ? 'Leave blank to keep the saved key' : meta.keyPlaceholder}
          value={apiKey}
          onChange={(e) => {
            setApiKey(e.target.value)
            resetFeedback()
          }}
          aria-describedby={`${id}-key-help`}
        />
        <p id={`${id}-key-help`} className="text-xs text-muted-foreground">
          Encrypted with your operating system’s secure storage and kept only on this computer.
        </p>
        {(() => {
          const looksLike = provider === 'custom' ? null : guessKeyProvider(apiKey)
          return looksLike && looksLike !== provider ? (
            <Alert tone="warning">
              <TriangleAlert aria-hidden="true" />
              <span>
                This looks like a <strong>{providerMeta(looksLike).name}</strong> key, not a {meta.name} key. Check you
                copied the right one, or go back and choose {providerMeta(looksLike).name}.
              </span>
            </Alert>
          ) : null
        })()}
      </div>

      {provider === 'custom' ? (
      <div className="space-y-2">
        <Label htmlFor={`${id}-model`}>Model ID</Label>
        <Input
          id={`${id}-model`}
          spellCheck={false}
          value={model}
          onChange={(e) => {
            setModel(e.target.value)
            resetFeedback()
          }}
          aria-describedby={`${id}-model-help`}
          required
        />
        <p id={`${id}-model-help`} className="text-xs text-muted-foreground">
          {meta.modelHint}
        </p>
      </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          CivilIntern picks a recommended model for each kind of work. You can change them under{' '}
          <strong>Your AI provider and models</strong> in Settings. Test Connection checks the key with{' '}
          <code className="font-mono">{model}</code>.
        </p>
      )}

      <div aria-live="polite" className="space-y-3">
        {test.kind === 'success' && (
          <Alert tone="success">
            <CheckCircle2 aria-hidden="true" />
            <span>
              <strong>Connected.</strong> {meta.name} answered using <code className="font-mono">{test.model}</code> in{' '}
              {(test.latencyMs / 1000).toFixed(1)}s.
            </span>
          </Alert>
        )}
        {test.kind === 'error' && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <span>{test.message}</span>
          </Alert>
        )}
        {saveError && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <span>{saveError}</span>
          </Alert>
        )}
        {savedNote && !saveError && <p className="text-sm text-muted-foreground">{savedNote}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => void runTest()} disabled={!canSubmit || test.kind === 'testing'}>
          {test.kind === 'testing' ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {test.kind === 'testing' ? 'Testing…' : 'Test Connection'}
        </Button>
        <Button type="submit" disabled={!canSubmit || saving || !aiConfig.encryptionAvailable}>
          {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {saveLabel}
        </Button>
        {showRemove && hasStoredKey && (
          <Button variant="ghost" onClick={() => void remove()} className="ml-auto text-danger">
            <Trash2 aria-hidden="true" />
            Remove key
          </Button>
        )}
      </div>
    </form>
  )
}
