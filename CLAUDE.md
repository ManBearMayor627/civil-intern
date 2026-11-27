# CLAUDE.md — Project Instructions for CivilIntern

## Project Overview
CivilIntern is a local-first Electron + React + TypeScript desktop app for civil engineering students searching for Summer 2027 internships. Always refer to `SPEC.md` as the source of truth for features, schema, and milestones.

## Architecture & Security Rules
- **Strict Process Separation:** All SQLite access (`better-sqlite3`), file parsing/export, and AI SDK calls MUST run in the Electron **Main** process. Never import Node modules or API keys in the Renderer.
- **Provider-Agnostic AI Layer:** Route all AI calls through a single `src/main/services/aiService.ts` using the Vercel AI SDK (`ai`) + provider packages (`@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/openai`). Never hardcode a single provider in feature code.
- **Typed IPC:** Define shared request/response types in `src/shared/types.ts` and expose them through `src/preload/index.ts`.
- **Safe External Links:** Validate URLs start with `http://` or `https://` before calling `shell.openExternal()`.
- **Key Storage:** Encrypt all provider API keys using Electron's `safeStorage` API. Never log API keys or full resume contents to stdout.

## AI Prompting & Reliability Rules
- **Structured Outputs:** All AI calls returning lists of firms, dossiers, fit checks, or cover letter suggestions MUST validate responses against Zod schemas in `src/shared/schemas.ts` before saving or rendering.
- **No Hallucinated Credentials:** Cover letter generation and review prompts must explicitly forbid inventing experience, coursework, GPAs, or software skills not present in the user's Master Resume.
- **Citations Required:** Firm Dossier project summaries must include source URLs returned by the provider's web search tool. If no verifiable projects are found, state that explicitly rather than guessing.
- **Graceful Errors:** Surface clear, human-readable error states for missing API keys, unsupported web search on custom endpoints, rate limits, network loss, or unreadable PDFs.

## UI & Accessibility Standards
- Use `shadcn/ui` (Radix primitives) for all interactive controls (dialogs, tabs, selects, dropdowns) so keyboard navigation and ARIA attributes work out of the box.
- Every view must be fully usable via keyboard (`Tab`, `Shift+Tab`, `Enter`, `Escape`).
- Maintain WCAG AA contrast in both Light and Dark themes.
- Avoid cluttered layouts; prioritize clean typography, generous spacing, and clear loading skeletons during AI web searches.

## Workflow
- Work **one Milestone at a time** as defined in `SPEC.md`.
- After completing each Milestone, run typecheck (`npm run typecheck`), lint/build checks, and summarize what was built and how to test it before moving to the next Milestone.
- Keep dependencies minimal and well-maintained.