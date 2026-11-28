import * as React from 'react'
import { ArrowLeft, ArrowRight, Clock, CreditCard, HardHat, KeyRound, ShieldCheck } from 'lucide-react'
import type { AIProviderId } from '@shared/types'
import { useApp } from '@/app-context'
import { call } from '@/lib/api'
import { PROVIDERS, providerMeta } from '@/lib/providers'
import { effectiveTaskModels, estimateMonthlyCost, isModelFamily } from '@shared/models'
import { Button } from '@/components/ui/button'
import { RadioCards } from '@/components/ui/radix'
import { Card } from '@/components/ui/primitives'
import { ProviderForm } from '@/components/ProviderForm'

const STEPS = ['Welcome', 'Choose a provider', 'Connect'] as const

/** First-run wizard, shown while no verified provider key exists (REQ-AI-02). */
export function Onboarding({
  onSkip,
  onDone,
  reopened = false
}: {
  onSkip: () => void
  /** Called after a key is saved (used when the guide was reopened from Settings). */
  onDone?: () => void
  /** Opened from Settings rather than on first run: "Skip" reads "Back to Settings". */
  reopened?: boolean
}) {
  const { aiConfig, setAiConfig } = useApp()
  const [step, setStep] = React.useState(0)
  const [provider, setProvider] = React.useState<AIProviderId>(aiConfig.activeProvider ?? 'google')
  const headingRef = React.useRef<HTMLHeadingElement>(null)

  // Move focus to each step's heading so keyboard and screen-reader users know where they are.
  React.useEffect(() => {
    headingRef.current?.focus()
  }, [step])

  const meta = providerMeta(provider)

  const afterSave = async () => {
    setAiConfig(await call(window.api.ai.setActiveProvider(provider)))
    onDone?.()
  }

  return (
    <main className="min-h-full bg-surface px-6 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <HardHat aria-hidden="true" className="size-6 text-primary" />
            CivilIntern
          </div>
          <ol aria-label="Setup progress" className="flex items-center gap-2 text-xs text-muted-foreground">
            {STEPS.map((label, i) => (
              <li
                key={label}
                aria-current={i === step ? 'step' : undefined}
                className={i === step ? 'font-semibold text-foreground' : undefined}
              >
                {i + 1}. {label}
                {i < STEPS.length - 1 && <span aria-hidden="true" className="ml-2">›</span>}
              </li>
            ))}
          </ol>
        </div>

        <Card className="bg-background p-8">
          {step === 0 && (
            <div className="space-y-6">
              <h1 ref={headingRef} tabIndex={-1} className="text-[2rem] leading-tight font-bold tracking-tight">
                Find your Summer 2027 civil engineering internship
              </h1>
              <p className="text-muted-foreground">
                CivilIntern helps you discover internships and firms, research their projects, check your resume’s fit,
                draft cover letters, and track every application.
              </p>
              <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
                <h2 className="font-semibold">What you’ll need</h2>
                <ul className="space-y-2">
                  <li className="flex gap-3">
                    <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>About 5 minutes, once.</span>
                  </li>
                  <li className="flex gap-3">
                    <KeyRound aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      An <strong>API key</strong> from an AI company. It’s like a password that lets CivilIntern use the AI
                      on your behalf. We’ll walk you through getting one.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <CreditCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      A card for prepaid credit. You pay the AI company only for what you use: roughly{' '}
                      <strong>$10–25 for a whole internship season</strong>, and you can set a spending cap. It’s not a
                      ChatGPT or Gemini subscription; those don’t include API keys.
                    </span>
                  </li>
                </ul>
                <p className="text-muted-foreground">
                  Got a key from your department, advisor or ASCE student chapter? You can use that instead and skip the
                  card.
                </p>
              </div>
              <div className="flex gap-3 rounded-lg bg-surface-2 p-4 text-sm">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
                <p>
                  <strong>Everything stays on your computer.</strong> CivilIntern uses your own AI provider key
                  (“bring your own key”). It’s encrypted on this device and sent only to the provider you choose.
                </p>
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <Button variant="ghost" onClick={onSkip}>
                  {reopened ? (
                    <>
                      <ArrowLeft aria-hidden="true" /> Back to Settings
                    </>
                  ) : (
                    'Skip for now'
                  )}
                </Button>
                <Button onClick={() => setStep(1)}>
                  Get started <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 ref={headingRef} tabIndex={-1} className="text-[2rem] leading-tight font-bold tracking-tight">
                  Choose your AI provider
                </h1>
                <p className="text-sm text-muted-foreground">
                  You can add more providers and switch between them later in Settings.
                </p>
              </div>
              <RadioCards
                ariaLabel="AI provider"
                value={provider}
                onValueChange={setProvider}
                className="sm:grid-cols-2"
                options={PROVIDERS.map((p) => {
                  const cost = isModelFamily(p.id) ? estimateMonthlyCost(p.id, effectiveTaskModels(p.id, null)) : null
                  return {
                    value: p.id,
                    label: p.name,
                    description: `${p.tagline}${cost !== null ? ` About $${cost.toFixed(2)} for a busy month.` : ''}`
                  }
                })}
              />
              <div className="flex justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowLeft aria-hidden="true" /> Back
                </Button>
                <Button onClick={() => setStep(2)}>
                  Continue <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 ref={headingRef} tabIndex={-1} className="text-[2rem] leading-tight font-bold tracking-tight">
                  Connect {meta.name}
                </h1>
                <p className="text-sm text-muted-foreground">Test the connection, then save to finish setup.</p>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed">
                <h2 className="mb-2 font-medium">How to get a key</h2>
                {meta.instructions}
              </div>
              <ProviderForm key={provider} provider={provider} saveLabel="Save & finish" onSaved={() => void afterSave()} />
              <div>
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft aria-hidden="true" /> Choose a different provider
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
