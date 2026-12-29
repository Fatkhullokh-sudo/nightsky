# Phase 3: Unified Product Design (proposal)

Status: **approved conditionally.** Phase 3.1 (foundation) is described in
[`../phase-3-1/README.md`](../phase-3-1/README.md). Nothing is merged or deployed, and the database is untouched.

Branch `design/phase-3-unified`, based on PR #10 (`feeb02b`).

## Approved, with changes

Indigo, Inter, Lucide icons, System theme by default, shared tokens and app shell, a Settings page,
sidebar / tablet rail / phone drawer, English, Uzbek and Russian.

Sidebar grouping for Phase 3.2 (planned items are labelled and cannot be clicked):

| Group | Items |
|---|---|
| Workspace | Overview, Campaigns, Analytics, Media Map, Studio |
| Marketplace | Placements, Orders, Requests, Referrals |
| Communication | Chat |
| Intelligence | AI advisor, AI Assistant (planned) |
| Management | Settings, Accounts (planned) |

The theme script is one shared file, `js/theme.js`, not a copy inside each page.
The sections below are the proposal as it was presented.

## Decisions needed

1. **Visual direction.** Recommended: use the look already approved in PR #4 (indigo, Inter, Lucide icons) everywhere. This replaces the navy and pink brand and the Unbounded headline font. The alternative is to keep today's brand and only make it consistent.
2. **Default theme** for new visitors. Recommended: System.
3. **Sidebar.** Your structure has no place for Placements, Orders, Requests, Chat, Referrals or the AI advisor, which all work today. Recommended: a "Marketplace" group for them.
4. **Accounts** is shown as planned, because no real ad account can be connected.

## 1–3. Current screens

Signed-in screens use a test stand-in for Supabase, not real data.

| Homepage | Dashboard (account overview) | Settings (a popup, not a page) |
|---|---|---|
| ![Current homepage](current-homepage.jpg) | ![Current dashboard](current-dashboard.jpg) | ![Current settings](current-settings.jpg) |

All pages: [light](current-all-light.jpg), [dark](current-all-dark.jpg), [tablet](current-all-tablet.jpg), [phone](current-all-phone.jpg). Map tiles are blank because the screenshot run blocks outside hosts.

## 4. Visual audit

Measured in Chromium at 1440px unless noted.

| Problem | What was seen | Technical cause |
|---|---|---|
| Buttons dwarf the logo | Wordmark 19px text, 22px tall. Hero button 54px tall. Headline 64px. | No size scale. `.brand` is set alone in `css/site.css`; `.btn` uses its own large padding. |
| Homepage header uses two rows | About 123px tall | Eleven items in one bar; from 1181 to 1599px the menu wraps to a second row. |
| Three navigation systems | Home: top menu. Tools: sidebar plus an almost empty top bar. Account: the same plus its own header buttons. | Headers are written by hand in each HTML file. `js/nav.js` only adds the sidebar. |
| Two "home" items | "Home" and "Overview" both use a house icon | Marketing page and account page are listed together in `js/nav.js`. |
| Headline sizes differ | 64px home, 51px tools, 29px account | `site.css`, `shop.css` and `account.css` each set `h1`. |
| Button and card styles differ | Corner radius 999, 14, 9 and 8px. Pills on home and account, rectangles on tools. | Three separate `button`, `.btn` and card rules. |
| Too many values | About 64 colours and 23 font sizes in 7 stylesheets; 9 different width breakpoints | No shared tokens. `site.css`, `shop.css` and `account.css` each define their own `:root`. |
| Phone header wraps | Campaigns, Placements, Map, Studio and Help put Settings on a second row | `.top` uses `flex-wrap` with the brand between the buttons. |
| Duplicated parts | Settings popup styled 3 times; headers, footers and head scripts copied | No shared component file and no build step. |
| 404 page looks unfinished | No sidebar, different font, always light | It loads only `shop.css`, with no font link and no scripts. |
| Settings is thin | A small popup with Language and Appearance; privacy choices only on the account page; theme options change order between pages | `js/settings.js` builds one popup and reorders the options on the homepage. |

### Language

The chosen language **is** kept between pages. The gaps:

- Placements in Russian: listing types, price units such as "/ video" and the test banner stay English.
- The About text on the Help page stays English.
- The 404 page is always English, and browser tab titles stay English.
- A second open tab keeps the old language until reloaded.

Cause: `js/settings.js` swaps English text for dictionary entries after the page is built. Any text missing from `js/i18n.js` silently stays English. Pages without the script are never translated.

## 5. Why the theme does not stay

Tested by choosing a theme on the homepage and then opening each page.

| Symptom | Cause |
|---|---|
| Campaigns stays light after choosing Dark | `campaigns.html` has no script that reads the saved theme. |
| 404 stays light | Same: it has no theme script. |
| With no choice made, the homepage is dark and other pages light | Each stylesheet has its own default. |
| The device's dark setting is ignored | Nothing reads `prefers-color-scheme`. There is no System mode. |
| A second open tab does not change | Nothing listens for the browser's `storage` event. |
| Dark looks different between pages | Three separate sets of dark colours. |

### Proposed fix

- One tiny script, identical in the `<head>` of every page, reads `ns-theme` (`light`, `dark` or `system`) and sets `data-theme` before the first paint. This avoids a flash. Saved `light` and `dark` choices keep working.
- `js/settings.js` follows device changes while System is selected, and listens for `storage` so open tabs update theme and language together.
- One token file holds both themes. Pages use token names, never their own colours.
- `scripts/check-site.js` fails if a page lacks the script.
- Language keeps `ns-lang`. A new test fails when visible text stays English in Uzbek or Russian.

## 6. Design system

**Brand.** A 28px mark and a 20px "NightSky" wordmark in a 64px public header (56px in the app). The mark is a four-point star on indigo. Header buttons are 36px; only hero actions are 44px.

**Type.** Inter, served from the repo, with Latin, Latin Extended and Cyrillic. Sizes: 12, 14, 16, 18, 26 (page title), 28 (numbers), 48 (hero; 36 on phones). Weights 400, 500, 600, 700.

**Colour.** Ratios are calculated WCAG contrast.

| Token | Dark | Light |
|---|---|---|
| Page | `#0B1020` | `#F6F7FB` |
| Sidebar | `#101729` | `#FFFFFF` |
| Surface / raised | `#151E32` / `#1B263D` | `#FFFFFF` / `#EEF0F7` |
| Border | `#29354D` | `#DDE1EC` |
| Field border | `#64748F` (3.5:1) | `#737D96` (4.1:1) |
| Text | `#F1F5F9` (15.2:1) | `#101729` (17.9:1) |
| Muted text | `#94A3B8` (5.9:1) | `#536079` (5.6:1) |
| Link | `#A5B4FC` (8.3:1) | `#3B3EC4` (6.9:1) |
| Primary fill, white text | `#5558E6` (5.4:1) | `#4B4ED6` (6.3:1) |
| Success / warning / danger | `#22C55E` / `#F59E0B` / `#EF4444` | `#12703A` / `#8A5A00` / `#B92B2B` |

**Spacing** 4, 8, 12, 16, 20, 24, 32, 48, 64. **Corners** 6 controls, 8 panels, 12 homepage frames.

| Component | Rule |
|---|---|
| Buttons | Primary, secondary, quiet, danger. 28, 36 or 44px. One primary per view. |
| Cards | Flat surface, 1px border, no shadow. |
| Forms | Visible label above, 36px (44px on touch), error text under the field. |
| Tables | Sticky header, numbers right-aligned, sideways scroll inside a focusable box on phones. |
| Icons | Lucide, 18px, 1.75 stroke. Icon-only controls have a name and tooltip. |
| Navigation | One sidebar in the app, one header on public pages. |
| Modals | Native `<dialog>`, focus returns on close, Escape closes, destructive actions confirm. |
| Notifications | Short messages announced to screen readers; the list stays in the header. |
| Layout | Sidebar open from 1180px, icon rail 640–1179px, drawer below 640px. |

## 7–9. Mockups

These are pictures of a direction, not working screens. Sample numbers are labelled. Planned items are plain text, not buttons. English only; Uzbek and Russian are longer and will be tested when built.

- Homepage: [desktop](mockup-homepage.jpg), [phone](mockup-homepage-phone.jpg)
- Sidebar: [desktop](mockup-sidebar.jpg), [tablet and phone](mockup-sidebar-devices.jpg)
- Settings: [dark](mockup-settings-dark.jpg), [light](mockup-settings-light.jpg), [phone](mockup-settings-phone.jpg)

The Overview in the sidebar mockup is simplified. The real one would be PR #4's approved Overview.

The homepage keeps the steps, fee calculator and questions. The headline preview ("try your headline on the street") and the ad type tabs are not drawn: I propose keeping both, restyled, below the hero.

## 10. Implementation plan

Each step is its own branch and PR, stopping for review.

| Step | Work | Main files |
|---|---|---|
| 3.1 Foundation | Tokens, fonts, theme script, System mode, tab sync | new `css/design-tokens.css`, `css/components.css`, `css/fonts/`; all `*.html`; `js/settings.js`; `scripts/check-site.js`; tests |
| 3.2 App shell | One sidebar and top bar, rail and drawer | `js/nav.js`, `css/nav.css`, app `*.html`, `js/components/icons.js` |
| 3.3 Settings page | New page; popup becomes a link to it | new `settings.html`; `js/settings.js`; `js/extras.js`; `js/i18n.js` |
| 3.4 Homepage | Redesign, keeping current functions | `index.html`, `css/site.css`, `js/site.js`, `js/i18n.js` |
| 3.5 Overview and Campaigns | Bring over PR #4 with three languages and light theme | `dashboard.html`, `campaigns.html`, related `js/` and `css/` |
| 3.6 Other pages | Placements, Map, Studio, account, Help, 404, `go.html` | `css/shop.css`, `css/account.css`, page CSS |

### Risks

- **PR #4 is older than the accessibility fixes.** A trial merge conflicts in `campaigns.html`. I would port its design onto this branch instead of merging it.
- **PR #4 has database-related code** (migration 009). Only the interface would be ported. No migration would run.
- **PR #4 is English and dark only**, so translation and the light theme are new work.
- **Performance.** Self-hosted Inter must not add layout shift: preload it and match the fallback size.

### Quality gate for every step

No drop from the PR #10 results: accessibility 100, layout shift 0.00, and mobile performance per page within normal run-to-run variation (index 98, campaigns 98, market 95, map 89, studio 98, account 87). All browser, unit and database checks pass.

Each step can be rolled back by reverting its PR; no data changes.

## Limits of this audit

Chromium only. No real phone or screen reader. Uzbek screens were not reviewed one by one.
