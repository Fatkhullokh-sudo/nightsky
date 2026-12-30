# Phase 3.2: Unified application shell

Waiting for review. Not merged, not deployed, no database change.

## What changed

- One sidebar and top bar for all app pages, built by `js/nav.js`. Page HTML keeps only its own buttons.
- Desktop: full sidebar that can be folded. Tablet (640 to 1179px): icon rail with names on pointer and keyboard. Phone: drawer.
- Groups: Workspace, Advertising, Operations, Marketplace, Intelligence, Communication, Management.
- Ad accounts, Media calendar, Responsibilities, Approvals and AI provider hub are marked Planned and cannot be clicked.
- Saved and Profile are kept (under Marketplace and Management). The working Connect AI button stays under Intelligence.
- The logo leads home; there is no separate Home entry next to Overview.
- Header, sidebar and footer follow the theme. Map tiles are darkened in dark mode.
- Lucide icons. No AI integration or paid service added.

## Tests (local, Chromium)

298 of 298 browser tests (including accessibility and the new `shell.spec.js`) and 34 of 34 unit tests pass.
See the pull request checks for GitHub's run and speed figures.

## Screenshots

| | Light | Dark |
|---|---|---|
| Desktop, Overview | ![](desktop-overview-light.jpg) | ![](desktop-overview-dark.jpg) |
| Desktop, Campaigns | ![](desktop-campaigns-light.jpg) | ![](desktop-campaigns-dark.jpg) |
| Tablet, icon rail | ![](tablet-rail-light.jpg) | ![](tablet-rail-dark.jpg) |
| Tablet, menu open | ![](tablet-open-light.jpg) | ![](tablet-open-dark.jpg) |
| Phone, account | ![](phone-account-light.jpg) | ![](phone-account-dark.jpg) |
| Phone, drawer | ![](phone-drawer-light.jpg) | ![](phone-drawer-dark.jpg) |

Phone drawer in [Uzbek](phone-drawer-uz.jpg) and [Russian](phone-drawer-ru.jpg).

## Relation to PR #12 and #13

PR #12 is another version of this phase, and #13 builds on it. On 2026-12-30, #12 failed its unit
checks and #13 failed browser and accessibility checks. Only one Phase 3.2 should be merged.

## Limitations

Chromium only; no real device or screen reader. Settings is still a popup (its page is a later phase).
