# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

## What gets signed

Only the Windows installer (`CivilIntern-Setup.exe`) attached to [GitHub Releases](https://github.com/ManBearMayor627/civil-intern/releases) of this repository is signed.

Every signed installer is built by the [Release workflow](.github/workflows/release.yml) on GitHub-hosted runners, directly from the source code in this public repository at the tagged commit. No binaries built on a personal computer are ever submitted for signing.

## Team roles

| Role | Members |
|---|---|
| Committers and reviewers | [ManBearMayor627](https://github.com/ManBearMayor627) |
| Approvers | [ManBearMayor627](https://github.com/ManBearMayor627) |

Every signing request is approved manually by an approver in SignPath. All team members use multi-factor authentication for GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

Specifically, CivilIntern only connects to the network when the user asks it to:

- **AI requests.** When the user runs a discovery search, firm dossier, fit check, requirements lookup, cover letter draft, review or rescore, Improve my resume, or tailoring tips, the relevant text (for example the user's name, resume, cover letter text and details, style sample, resume to-do list, profile preferences, firm dossier, and job details) is sent to the AI provider the user configured (Anthropic, Google, OpenAI, or a custom endpoint chosen by the user), using the user's own API key. Those providers' own privacy policies apply.
- **Link checks.** To verify links shown in search results and saved opportunities, CivilIntern requests those web pages from the computer it runs on. Only the page address is requested; no user data is sent.
- **Opening links.** When the user clicks a link, it opens in the user's default web browser.

CivilIntern has no server, account, analytics or telemetry. All profile data, documents, opportunities and cover letters are stored locally on the user's computer, and API keys are encrypted with the operating system's secure storage.
