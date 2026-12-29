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
| GitHub checks on PR #11 (includes database tests and secret scan) | all passed |
| Site check and script syntax | 0 problems |

Theme and language synchronisation (`tests/browser/foundation.spec.js`, desktop and phone):
System follows the device on every page and while the page is open; a stored choice wins; a theme or
language chosen in one tab reaches another; the theme still works with storage blocked.

One test changed: "does not swap fonts after painting" checked the Google Fonts address. The fonts
are now local, so it checks the preload and that all three Inter faces use `font-display: optional`.

## Performance against PR #10

Lighthouse, mobile (score, LCP). Compare GitHub with GitHub, and the last two columns with each other.

| Page | PR #10 on GitHub | Phase 3.1 on GitHub | PR #10, review machine | Phase 3.1, review machine |
|---|---|---|---|---|
| Home | 98, 1.9s | 98, 1.9s | not repeated | 98, 1.9s |
| Campaigns | 98, 2.0s | 98, 2.0s | not repeated | 98, 2.0s |
| Placements | 95, 2.4s | **88, 3.1s** | 87, 3.1s (9 runs) | 88, 3.1s (9 runs) |
| Map | 89, 2.9s | 91, 2.8s | 91, 2.8s (5 runs) | 91, 2.8s (5 runs) |
| Studio | 98, 1.9s | 98, 2.0s | not repeated | 98, 2.0s |
| Account | 87, 3.2s | 95, 2.4s | 83, 3.5s (9 runs) | 82, 3.6s (9 runs) |

Placements is lower on GitHub than PR #10 was. On one machine, old and new measure the same, and
Account moved the opposite way on GitHub, so this looks like run-to-run variation. It is not proven.
Accessibility is 100 everywhere. Layout shift is 0.00, except 0.01 on Studio desktop in the review run.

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
- Chromium only. No real phone or screen reader. Database tests ran on GitHub only.
