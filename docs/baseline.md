# Quality baseline, 28 December 2026

Measured by the GitHub checks on commit `4118360` (website code from `main` at `28dff9d`). Compare later
work against these numbers. Lighthouse figures are the median of three simulated runs on a local copy with
outside hosts blocked (no web fonts or map images), so the live site will differ.

## Lighthouse
Goals: scores 90+ (performance) and 95+ (the rest), LCP at most 2.5 s, CLS at most 0.1.

| Page | Screen | Performance | Accessibility | Best practices | SEO | LCP | CLS | Blocking time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| index | phone | 98 | 100 | 96 | 100 | 1.8 s | 0.00 | 0 ms |
| campaigns | phone | 75 | 100 | 96 | 100 | 2.0 s | 0.64 | 0 ms |
| market | phone | 78 | 100 | 96 | 100 | 2.4 s | 0.33 | 9 ms |
| map | phone | 74 | 97 | 96 | 100 | 2.8 s | 0.36 | 0 ms |
| studio | phone | 82 | 100 | 96 | 100 | 1.9 s | 0.36 | 0 ms |
| live | phone | 92 | 100 | 96 | 90 | 2.4 s | 0.09 | 0 ms |
| index | desktop | 100 | 100 | 96 | 100 | 0.4 s | 0.00 | 0 ms |
| campaigns | desktop | 79 | 96 | 96 | 100 | 0.5 s | 0.52 | 0 ms |
| market | desktop | 93 | 96 | 96 | 100 | 0.7 s | 0.16 | 0 ms |
| map | desktop | 100 | 93 | 96 | 100 | 0.6 s | 0.00 | 0 ms |
| studio | desktop | 91 | 96 | 96 | 100 | 0.5 s | 0.19 | 0 ms |
| live | desktop | 93 | 96 | 96 | 90 | 0.7 s | 0.15 | 0 ms |

Layout shift varies between machines and runs. INP needs real visitors and is not measured.

## Accessibility (axe-core)
58 of 68 page scans fail (17 views, dark and light, desktop and phone).

| Rule | Level | Failing scans | Where |
| --- | --- | --- | --- |
| region | moderate | 48 | most pages |
| color-contrast | serious | 30 | most pages |
| heading-order | moderate | 4 | profile |
| label-content-name-mismatch | serious | 4 | placements |
| link-in-text-block | serious | 4 | map |
| scrollable-region-focusable | serious | 2 | analytics |

## Layout
Sideways scrolling in 4 of 112 views: the home page at 1280 px (18 px, hides part of "Sign up") and at
320 px (2 px).

## Other known bugs (not covered by a test yet)
- Campaigns ignores dark mode.
- A failed log-in can raise an unhandled script error.
- Analytics labels every amount USD and reads only the first 1,000 rows (issues #6, #7).
