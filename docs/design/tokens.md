# Design tokens

One source: [`css/design-tokens.css`](../../css/design-tokens.css). Shared element styles:
[`css/components.css`](../../css/components.css). Every page loads both, before its own
stylesheet, and `js/theme.js` in `<head>`. `scripts/check-site.js` fails if a page does not.

Page stylesheets use token names, not their own colours. The exceptions are pictures: the home
street illustration, map markers and the ad preview in Studio keep their own colours.

## Theme

| Choice | Stored in `ns-theme` | What is shown |
|---|---|---|
| System (default) | `system` or nothing | the device's light or dark setting, followed live |
| Light | `light` | light |
| Dark | `dark` | dark |

`js/theme.js` sets `data-theme="light|dark"` on `<html>` before the first paint. Other tabs follow
through the browser's `storage` event; so does the language (`ns-lang`, in `js/settings.js`).
If storage is blocked, the choice lasts until the page is closed.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F6F7FB` | `#0B1020` | page |
| `--surface` | `#FFFFFF` | `#151E32` | cards, panels, fields |
| `--raised` | `#EEF0F7` | `#1B263D` | raised or secondary areas |
| `--tint` | `#E3E4FC` | `#28285C` | selected or highlighted |
| `--border` | `#DDE1EC` | `#29354D` | dividers, card edges |
| `--field` | `#737D96` | `#64748F` | form field borders (3:1 or more) |
| `--text` | `#101729` | `#F1F5F9` | text |
| `--muted` | `#536079` | `#94A3B8` | secondary text |
| `--link` | `#3B3EC4` | `#A5B4FC` | links |
| `--ring` | `#3B3EC4` | `#A5B4FC` | focus ring |
| `--fill` / `--fill-hover` | `#4B4ED6` / `#3B3EC4` | `#5558E6` / `#4A4CD4` | primary button |
| `--on-fill` | `#FFFFFF` | `#FFFFFF` | text on primary button |
| `--success` | `#12703A` | `#22C55E` | success |
| `--warning` / `--warning-bg` | `#8A5A00` / `#FCEBC4` | `#F59E0B` / `#3D2F0B` | warnings, test-mode notices |
| `--danger` | `#B92B2B` | `#F87171` | errors |

The app frame (header, sidebar, footer) is night-coloured in both themes until Phase 3.2:
`--chrome-bg`, `--chrome-raised`, `--chrome-line`, `--chrome-field`, `--chrome-text`,
`--chrome-muted`, `--chrome-accent`. `--brand` (`#5558E6`) is the mark.

## Type, corners, brand

- `--font`: Inter, served from `css/fonts/` (Latin, Latin Extended, Cyrillic; licence alongside),
  `font-display: optional` so a late font never moves the page.
- `--r-control` 6px, `--r-panel` 8px, `--r-frame` 12px.
- Brand mark: a four-point star on indigo, added by `components.css` before `.brand` and `.side-brand`.

Spacing and type sizes are not tokens yet; they move in with the shared components from 3.2.
