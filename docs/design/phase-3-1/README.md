# Phase 3.1: Design Foundation

Waiting for review. Not merged, not deployed, no database change.

## What changed

- One token file and one shared stylesheet for all pages. See [tokens](../tokens.md).
- Inter served from the site. Indigo replaces the old navy and pink interface colours.
- One theme script on every page, with System as the default. Campaigns and the 404 page now keep the theme.
- Theme and language follow across open tabs.
- Page layout, navigation, functions and privacy settings are unchanged.

## Test results (run locally, Chromium)

| Check | Result |
|---|---|
| Unit tests | 34 of 34 |
| Page, flow, feature, layout, keyboard and foundation browser tests | 165 of 165 (the two token tests were fixed and rerun) |
| Accessibility (axe, light and dark, three languages) | 116 of 116 |
| Sideways scroll, 112 page views | none |
| Site check and script syntax | 0 problems |

Theme and language synchronisation (`tests/browser/foundation.spec.js`, desktop and phone):
System follows the device on every page and while the page is open; a stored choice wins; a theme or
language chosen in one tab reaches another; the theme still works with storage blocked.

One test changed: "does not swap fonts after painting" checked the Google Fonts address. The fonts
are now local, so it checks the preload and that all three Inter faces use `font-display: optional`.

## Performance against PR #10

Lighthouse, mobile. PR #10 figures are from GitHub's run; the others from the review machine, so
compare the last two columns.

| Page | PR #10 (GitHub) | PR #10 (same machine) | Phase 3.1 (same machine) |
|---|---|---|---|
| Home | 98, LCP 1.9s | not repeated | 98, 1.9s |
| Campaigns | 98, 2.0s | not repeated | 98, 2.0s |
| Placements | 95, 2.4s | 87, 3.1s (9 runs) | 88, 3.1s |
| Map | 89, 2.9s | 91, 2.8s (5 runs) | 91, 2.8s |
| Studio | 98, 1.9s | not repeated | 98, 2.0s |
| Account | 87, 3.2s | 83, 3.5s (9 runs) | 82, 3.6s |

Placements and Account vary a lot between runs (Account measured 82 to 93). Side by side they match
the old version. Accessibility is 100 and layout shift 0.00 on phone; Studio desktop shows 0.01.

## Screenshots

| Page | Light | Dark |
|---|---|---|
| Home | ![](index-light.jpg) | ![](index-dark.jpg) |
| Campaigns | ![](campaigns-light.jpg) | ![](campaigns-dark.jpg) |
| Placements | ![](market-light.jpg) | ![](market-dark.jpg) |
| Map (tiles blocked in this run) | ![](map-light.jpg) | ![](map-dark.jpg) |
| Studio | ![](studio-light.jpg) | ![](studio-dark.jpg) |
| Account (test stand-in data) | ![](account-light.jpg) | ![](account-dark.jpg) |
| Settings popup | ![](settings-light.jpg) | ![](settings-dark.jpg) |

Phone: home [Uzbek](index-phone-uz.jpg), [Russian](index-phone-ru.jpg); account
[Uzbek](account-phone-uz.jpg), [Russian](account-phone-ru.jpg).

## Known limitations and remaining work

- Header, sidebar and footer stay night-coloured in the light theme until 3.2.
- Sidebar grouping, icon rail and drawer (3.2), Settings page (3.3), homepage (3.4), PR #4 port (3.5), other pages (3.6).
- The home header still wraps to two rows from 1181 to 1599px, as before.
- Some Uzbek and Russian text is still English: listing types and price units, the Help "About" text, 404, tab titles.
- Studio still loads two Google fonts, offered as fonts for the ad itself.
- Spacing and type sizes are not tokens yet.
- Chromium only. No real phone or screen reader. Database tests were not run locally; no database file changed.
