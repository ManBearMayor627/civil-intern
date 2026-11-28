import * as React from 'react'
import { CheckCircle2, Loader2, RotateCcw, TriangleAlert } from 'lucide-react'
import type { AIProviderId, TaskModelTestResult } from '@shared/types'
import {
  AI_TASKS,
  DEFAULT_TASK_MODELS,
  MODEL_CATALOG,
  PRICES_AS_OF,
  TASK_INFO,
  TYPICAL_MONTH,
  effectiveTaskModels,
  estimateActionCost,
  estimateMonthlyCost,
  findCatalogModel,
  isModelFamily,
  type AITask,
  type ModelFamily,
  type TaskModels
} from '@shared/models'
import { useApp } from '@/app-context'
import { call, errorMessage } from '@/lib/api'
import { PROVIDERS, providerMeta } from '@/lib/providers'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives'
import { RadioCards, SelectField } from '@/components/ui/radix'

const CUSTOM = '__custom__'
const money = (n: number) => `$${n.toFixed(2)}`
const price = (input: number, output: number) => `${money(input)} / ${money(output)}`
/** Plural labels for the monthly estimate's activity list (keys match TYPICAL_MONTH). */
const ACTION_PLURALS: Record<string, string> = {
  'Discover search': 'internship searches',
  'Firm dossier': 'firm dossiers',
  'Find requirements': 'requirement lookups',
  'Fit check': 'fit checks',
  'Cover letter draft': 'cover letter drafts',
  'Cover letter review': 'cover letter reviews',
  'Cover letter rescore': 'cover letter rescores',
  'Improve my resume': 'resume improvement runs',
  'Tailoring tips': 'tailoring tips'
}
/** "4 internship searches, 8 firm dossiers, …": exactly the activity the monthly estimate counts. */
const TYPICAL_MONTH_TEXT = Object.entries(TYPICAL_MONTH)
  .map(([action, n]) => `${n} ${ACTION_PLURALS[action] ?? action}`)
  .join(', ')

/**
 * Settings card and the single place the student chooses their AI provider. Picking a provider
 * that has a saved key makes it the one the app uses; its model for each kind of work is shown
 * below and can be upgraded (or downgraded) per task. Picking one without a key previews it and
 * keeps the current provider running. Choices save immediately; untouched tasks follow the
 * recommended defaults in @shared/models.
 */
export function TaskModelsCard() {
  const { aiConfig, setAiConfig } = useApp()
  const active = aiConfig.activeProvider
  const [selected, setSelected] = React.useState<AIProviderId>(active ?? 'google')
  const [error, setError] = React.useState<string | null>(null)
  const [testing, setTesting] = React.useState(false)
  const [results, setResults] = React.useState<TaskModelTestResult[] | null>(null)

  // Follow the active provider when it changes (for example after saving the first key above).
  const [seenActive, setSeenActive] = React.useState(active)
  if (active !== seenActive) {
    setSeenActive(active)
    if (active) setSelected(active)
  }

  const selectedStatus = aiConfig.providers.find((p) => p.provider === selected)
  const selectedName = providerMeta(selected).name

  const activate = async (provider: AIProviderId) => {
    setError(null)
    try {
      setAiConfig(await call(window.api.ai.setActiveProvider(provider)))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const choose = (provider: AIProviderId) => {
    setSelected(provider)
    setResults(null)
    setError(null)
    const s = aiConfig.providers.find((p) => p.provider === provider)
    if (s?.hasKey && s.verifiedAt && provider !== active) void activate(provider)
  }

  return (
    <Card aria-labelledby="task-models-heading">
      <CardHeader>
        <CardTitle id="task-models-heading">Your AI provider and models</CardTitle>
        <CardDescription>
          Choose the provider CivilIntern uses. It picks a low-cost model where the app checks the answer anyway, and
          the best model for the cover letter you send. One API key covers every model from that provider. Upgrade any
          task if you want better results.
        </CardDescription>
      </CardHeader>

      <div className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Provider</legend>
          <RadioCards<AIProviderId>
            ariaLabel="AI provider"
            value={selected}
            onValueChange={choose}
            className="sm:grid-cols-2 xl:grid-cols-4"
            options={PROVIDERS.map((p) => {
              const s = aiConfig.providers.find((x) => x.provider === p.id)
              const state = active === p.id ? 'In use' : s?.hasKey ? 'Key saved' : 'No key yet'
              const m = isModelFamily(p.id)
                ? estimateMonthlyCost(p.id, s?.taskModels ?? effectiveTaskModels(p.id, null))
                : null
              return {
                value: p.id,
                label: p.name,
                description: isModelFamily(p.id)
                  ? `${state}${m !== null ? ` · about ${money(m)}/month` : ''}`
                  : `${state} · one model, no web search`
              }
            })}
          />
        </fieldset>

        <div aria-live="polite" className="space-y-3">
          {!selectedStatus?.hasKey && (
            <Alert tone="warning">
              <TriangleAlert aria-hidden="true" />
              <span>
                <strong>No {selectedName} key yet.</strong> Add one under AI providers above to use it.
                {active && active !== selected
                  ? ` Until then, CivilIntern keeps using ${providerMeta(active).name}.`
                  : ' The app can’t run AI features until a key is saved.'}
              </span>
            </Alert>
          )}
          {selectedStatus?.hasKey && !selectedStatus.verifiedAt && active !== selected && (
            <Alert tone="warning">
              <TriangleAlert aria-hidden="true" />
              <span>
                <strong>Your {selectedName} key isn’t verified yet.</strong> Run Test Connection for {selectedName} under
                AI providers above, then come back here to use it.
                {active ? ` Until then, CivilIntern keeps using ${providerMeta(active).name}.` : ''}
              </span>
            </Alert>
          )}
          {selectedStatus?.hasKey && selectedStatus.verifiedAt && active !== selected && (
            <Alert tone="info">
              <span className="flex flex-wrap items-center gap-3">
                <span>
                  Your {selectedName} key is saved, but CivilIntern is using {active ? providerMeta(active).name : 'no provider'}.
                </span>
                <Button size="sm" onClick={() => void activate(selected)}>
                  Use {selectedName}
                </Button>
              </span>
            </Alert>
          )}
          {error && (
            <Alert tone="danger">
              <TriangleAlert aria-hidden="true" />
              <span>{error}</span>
            </Alert>
          )}
        </div>

        {isModelFamily(selected) ? (
          <FamilyModels
            key={selected}
            family={selected}
            testing={testing}
            setTesting={setTesting}
            results={results}
            setResults={setResults}
            setError={setError}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            A custom endpoint uses the one model you enter under AI providers for every task, and can’t search the web,
            so Find Internships and Firm Dossiers aren’t available with it.
          </p>
        )}
      </div>
    </Card>
  )
}

/** The four task rows, cost estimate and model test for one provider family. */
function FamilyModels({
  family,
  testing,
  setTesting,
  results,
  setResults,
  setError
}: {
  family: ModelFamily
  testing: boolean
  setTesting: (v: boolean) => void
  results: TaskModelTestResult[] | null
  setResults: (v: TaskModelTestResult[] | null) => void
  setError: (v: string | null) => void
}) {
  const { aiConfig, setAiConfig } = useApp()
  const status = aiConfig.providers.find((p) => p.provider === family)
  const overrides = status?.taskOverrides ?? {}
  const models: TaskModels = status?.taskModels ?? effectiveTaskModels(family, null)
  const changedCount = AI_TASKS.filter((t) => overrides[t]).length

  const save = async (next: Partial<TaskModels> | null) => {
    setError(null)
    setResults(null)
    try {
      setAiConfig(await call(window.api.ai.setTaskModels(family, next)))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const setTask = (task: AITask, model: string) => void save({ [task]: model })

  const test = async () => {
    setTesting(true)
    setError(null)
    setResults(null)
    try {
      setResults(await call(window.api.ai.testTaskModels(family)))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setTesting(false)
    }
  }

  const discover = estimateActionCost(family, models, 'Discover search')
  const monthly = estimateMonthlyCost(family, models)

  return (
      <div className="space-y-6">
        <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Model for each task">
          {AI_TASKS.map((task) => (
            <TaskRow
              key={`${family}-${task}`}
              family={family}
              task={task}
              model={models[task]}
              changed={Boolean(overrides[task])}
              onChange={(m) => setTask(task, m)}
              result={results?.find((r) => r.task === task) ?? null}
            />
          ))}
        </ul>

        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {discover !== null && monthly !== null ? (
              <>
                Estimated cost: about <strong className="text-foreground">{money(discover)}</strong> per internship search
                and <strong className="text-foreground">{money(monthly)}</strong> for a busy month ({TYPICAL_MONTH_TEXT}).{' '}
              </>
            ) : (
              <>No estimate for custom model IDs. </>
            )}
            Rough figures from {PRICES_AS_OF} list prices; your bill depends on how much you use the app.
            {family === 'google' && ' Includes Google’s 5,000 free web searches a month.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => void test()} disabled={!status?.hasKey || testing}>
            {testing ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
            {testing ? 'Testing…' : 'Test these models'}
          </Button>
          <Button variant="ghost" onClick={() => void save(null)} disabled={changedCount === 0}>
            <RotateCcw aria-hidden="true" />
            Reset to recommended
          </Button>
          {!status?.hasKey && (
            <span className="text-sm text-muted-foreground">Save a {providerMeta(family).name} key above to test.</span>
          )}
        </div>

        <div aria-live="polite">
          {testing && (
            <p className="text-sm text-muted-foreground">Sending a one-word test to each model…</p>
          )}
          {results && <TestSummary results={results} />}
        </div>
      </div>
  )
}

function TestSummary({ results }: { results: TaskModelTestResult[] }) {
  const failed = results.filter((r) => !r.ok)
  if (failed.length === 0) {
    return (
      <Alert tone="success">
        <CheckCircle2 aria-hidden="true" />
        <span>
          <strong>All {results.length} tasks work with your key.</strong> Each model answered a one-word test.
        </span>
      </Alert>
    )
  }
  return (
    <Alert tone="danger">
      <TriangleAlert aria-hidden="true" />
      <span>
        <strong>
          {failed.length} of {results.length} tasks couldn’t reach their model:
        </strong>{' '}
        {failed.map((r) => `${TASK_INFO[r.task].label} (${r.model})`).join(', ')}. The reason is shown under each one.
        Pick another model or reset to recommended.
      </span>
    </Alert>
  )
}

function TaskRow({
  family,
  task,
  model,
  changed,
  onChange,
  result
}: {
  family: ModelFamily
  task: AITask
  model: string
  changed: boolean
  onChange: (model: string) => void
  result: TaskModelTestResult | null
}) {
  const id = React.useId()
  const info = TASK_INFO[task]
  const recommended = DEFAULT_TASK_MODELS[family][task]
  const inCatalog = Boolean(findCatalogModel(family, model))
  const [customMode, setCustomMode] = React.useState(!inCatalog)
  const [customId, setCustomId] = React.useState(inCatalog ? '' : model)

  // Follow the saved model when it changes from outside this row (Reset to recommended).
  const [seenModel, setSeenModel] = React.useState(model)
  if (model !== seenModel) {
    setSeenModel(model)
    setCustomMode(!inCatalog)
    setCustomId(inCatalog ? '' : model)
  }

  const options = [
    ...MODEL_CATALOG[family].map((m) => ({
      value: m.id,
      label: `${m.name} · ${price(m.inputPrice, m.outputPrice)}${m.id === recommended ? ' · Recommended' : ''}`
    })),
    { value: CUSTOM, label: 'Other model ID…' }
  ]
  const current = findCatalogModel(family, model)

  return (
    <li className="grid gap-3 p-4 md:grid-cols-[1fr_minmax(16rem,22rem)] md:items-start">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`${id}-select`} className="text-sm font-medium">
            {info.label}
          </Label>
          {changed ? <Badge tone="warning">Changed</Badge> : <Badge tone="success">Recommended</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">{info.usedFor}.</p>
        <p className="text-xs text-muted-foreground">{info.needs}</p>
      </div>
      <div className="space-y-2">
        <SelectField
          id={`${id}-select`}
          value={customMode ? CUSTOM : model}
          placeholder="Choose a model"
          options={options}
          onValueChange={(v) => {
            if (v === CUSTOM) {
              setCustomMode(true)
              return
            }
            setCustomMode(false)
            if (v !== model) onChange(v)
          }}
        />
        {customMode && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (customId.trim()) onChange(customId.trim())
            }}
          >
            <Input
              aria-label={`${info.label} model ID`}
              spellCheck={false}
              placeholder="Exact model ID"
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
            />
            <Button type="submit" variant="secondary" disabled={!customId.trim()}>
              Use
            </Button>
          </form>
        )}
        <p className="text-xs text-muted-foreground">
          {current
            ? `${current.tier === 'budget' ? 'Low cost' : current.tier === 'standard' ? 'Balanced' : 'Premium'} · per million tokens in / out${current.note ? ` · ${current.note}` : ''}`
            : `Using ${model}. Use “Test these models” to check your key can reach it.`}
        </p>
        {result && (
          <p className={`flex items-start gap-1.5 text-xs ${result.ok ? 'text-success' : 'text-danger'}`}>
            {result.ok ? (
              <CheckCircle2 aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            ) : (
              <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            )}
            <span>
              {result.ok ? `Works (${((result.latencyMs ?? 0) / 1000).toFixed(1)}s)` : result.message}
            </span>
          </p>
        )}
      </div>
    </li>
  )
}
