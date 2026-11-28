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

### Design system: matte "Nordic Pine & Glassmorphic"
All UI must follow this system. Tokens live in `src/renderer/src/index.css`; use the token classes (`bg-surface`, `bg-surface-2`, `bg-active`, `bg-field`, `border-border`, `border-input`, `bg-primary`, `text-muted-foreground`, …) and never hard-code colours in components.
- **Dark (default) palette:** background `#101618`; frosted panels `rgba(22,34,38,0.55)` (dialogs and menus `rgba(29,44,48,0.94)`); fine borders `rgba(110,134,130,0.25)`; text `#F2F7F5` / muted `#9CAEA9`; primary mint-jade `#5EE0B5` (hover `#4AD1A4`) with dark forest text `#0E1A16`.
- **Light palette:** background `#F3F7F5`; panels `rgba(255,255,255,0.62)`; borders `rgba(154,174,169,0.35)`; text `#12201D` / muted `#4B5E59`; primary deep pine `#1B5B46` (hover `#144534`) with white text.
- **Accent colours:** the user picks Pine (default), Glacier, Aurora, Ember or Rose in Settings. Each overrides only the primary family (`--primary`, `--primary-hover`, `--primary-foreground`, `--primary-soft(-foreground)`, `--ring`, and the first background wash) via `html[data-accent]`. Use the primary tokens for anything accent-coloured so it follows the user's choice; a new accent must pass the same contrast checks in both themes.
- **Glass:** cards, the sidebar, Kanban columns, dialogs and menus use a translucent surface token plus `backdrop-blur-md` over the page's two very soft background washes.
- **Matte, never glowing:** no neon or coloured `box-shadow`s, glows, or gradients on buttons, tabs, badges or active states. Primary buttons are flat fills that darken slightly on hover; secondary buttons are a translucent fill (`bg-surface-2`) with a soft border; the active sidebar item and active tab are a frosted pill (`bg-active`) with a thin `border-border-strong`.
- **Curves:** `rounded-card` (`--radius`, 1.25rem) for cards, panels and dialogs; `rounded-2xl` for nested panels and list rows; `rounded-xl` for inputs, buttons, selects and tabs; `rounded-full` for discipline, location and skill tags.
- **Motion:** calm `transition-colors duration-200` on hover; respect `prefers-reduced-motion`.
- **Contrast (REQ-A11Y-01):** every text/background pair is ≥ 4.5:1 and every control outline and focus ring ≥ 3:1, measured with translucent layers composited over the background. Decorative panel borders may be low-contrast, but form controls (inputs, selects, checkboxes) must use `border-input`, which meets 3:1. When adding or changing a token, re-check contrast in both themes.

## Workflow
- Work **one Milestone at a time** as defined in `SPEC.md`.
- After completing each Milestone, run typecheck (`npm run typecheck`), lint/build checks, and summarize what was built and how to test it before moving to the next Milestone.
- Keep dependencies minimal and well-maintained.