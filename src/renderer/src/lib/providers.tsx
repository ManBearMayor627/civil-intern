import type * as React from 'react'
import type { AIProviderId } from '@shared/types'
import { ExternalLink } from '@/components/ExternalLink'

export interface ProviderMeta {
  id: AIProviderId
  name: string
  tagline: string
  keyPlaceholder: string
  modelHint: string
  /** REQ-AI-03: provider-specific steps for a shared key or a personal key with a spend cap. */
  instructions: React.ReactNode
}

const sharedKeyStep = (
  <li>
    <strong>Have a shared key?</strong> If your department, advisor, or student chapter gave you a key, paste it
    below and skip the rest.
  </li>
)

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'google',
    name: 'Google Gemini',
    tagline: 'Recommended for students: lowest cost, and 5,000 free web searches a month.',
    keyPlaceholder: 'AIza…',
    modelHint: 'For example gemini-4-hydrogen.',
    instructions: (
      <ol className="list-decimal space-y-2 pl-5">
        {sharedKeyStep}
        <li>
          Open <ExternalLink href="https://aistudio.google.com/apikey">Google AI Studio → API keys</ExternalLink> and sign in
          with your Google account.
        </li>
        <li>
          Choose <strong>Create API key</strong>, then <strong>Copy</strong>. It starts with <code className="font-mono">AIza</code>.
        </li>
        <li>
          Turn on billing for the key’s project and add a small{' '}
          <ExternalLink href="https://console.cloud.google.com/billing">budget alert</ExternalLink> (for example $10 a month)
          so you’re never surprised.
        </li>
        <li>Paste the key below, choose Test Connection, then Save.</li>
      </ol>
    )
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    tagline: 'Strong writing and reasoning; supports live web search.',
    keyPlaceholder: 'sk-ant-…',
    modelHint: 'For example claude-opus-5-5, or claude-haiku-5-5 for lower cost.',
    instructions: (
      <ol className="list-decimal space-y-2 pl-5">
        {sharedKeyStep}
        <li>
          Sign in to the <ExternalLink href="https://platform.claude.com/settings/keys">Claude Console API keys page</ExternalLink>{' '}
          and choose <strong>Create Key</strong>. Copy it right away; it starts with{' '}
          <code className="font-mono">sk-ant-</code> and is shown only once.
        </li>
        <li>
          Add prepaid credit under <ExternalLink href="https://platform.claude.com/settings/billing">Billing</ExternalLink>. $10–25 covers
          a typical search season.
        </li>
        <li>
          Set a monthly spend cap under{' '}
          <ExternalLink href="https://platform.claude.com/settings/limits">Limits</ExternalLink> so a typo can never run up a bill.
          A few dollars a month is plenty for an internship search.
        </li>
      </ol>
    )
  },
  {
    id: 'openai',
    name: 'OpenAI',
    tagline: 'GPT models; supports live web search.',
    keyPlaceholder: 'sk-…',
    modelHint: 'Any chat model ID your account can use, for example gpt-6-luna.',
    instructions: (
      <ol className="list-decimal space-y-2 pl-5">
        {sharedKeyStep}
        <li>
          Go to <ExternalLink href="https://platform.openai.com/api-keys">OpenAI API keys</ExternalLink> and choose{' '}
          <strong>Create new secret key</strong>. Copy it right away; it starts with <code className="font-mono">sk-</code>.
        </li>
        <li>
          Add prepaid credit under{' '}
          <ExternalLink href="https://platform.openai.com/settings/organization/billing">Billing</ExternalLink>. $10–25 covers a typical
          search season.
        </li>
        <li>
          Set a monthly budget under{' '}
          <ExternalLink href="https://platform.openai.com/settings/organization/limits">Organization → Limits</ExternalLink>.
        </li>
      </ol>
    )
  },
  {
    id: 'custom',
    name: 'Custom (OpenAI-compatible)',
    tagline: 'Local or self-hosted servers. No automated web discovery.',
    keyPlaceholder: 'Key, or any placeholder for local servers',
    modelHint: 'The model name your server expects.',
    instructions: (
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Enter your server’s OpenAI-compatible base URL, for example <code className="font-mono">http://localhost:11434/v1</code>.
        </li>
        <li>Paste its API key. Local servers that don’t check keys accept any placeholder, such as “local”.</li>
        <li>
          Custom endpoints can’t run live web search, so internship discovery will use Manual / Handshake Import
          instead.
        </li>
      </ol>
    )
  }
]

export const providerMeta = (id: AIProviderId): ProviderMeta => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]

/** Which provider a pasted key looks like it belongs to, from its well-known prefix. */
export function guessKeyProvider(key: string): AIProviderId | null {
  const k = key.trim()
  if (k.startsWith('sk-ant-')) return 'anthropic'
  if (k.startsWith('AIza')) return 'google'
  if (k.startsWith('sk-')) return 'openai'
  return null
}
