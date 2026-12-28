# Testing

`.github/workflows/checks.yml` runs these on every pull request and on `main`. It uses no secrets and never
reaches the production database.

| Check | Run it yourself |
| --- | --- |
| Unit tests | `node --test` |
| JavaScript syntax | `node scripts/check-syntax.js` |
| Missing files, cache versions, duplicate ids, server keys | `node scripts/check-site.js` |
| Edge Function types | `deno check supabase/functions/advisor/index.ts` |
| Database rules (needs a local PostgreSQL) | `sh supabase/tests/run.sh` |
| Browser tests | `cd tests/browser && npm ci && npx playwright install chromium && npx playwright test pages flows features layout keyboard` |
| Lighthouse baseline (report only) | `cd tests/browser && node lighthouse.js` |
| Layout at 8 screen widths (report only) | `cd tests/browser && node layout.js` |
| Accessibility | `cd tests/browser && npx playwright test a11y` |
| Libraries in `js/vendor` | `cd tests/vendor && npm ci --ignore-scripts && node verify.js && npm audit` |
| Secrets | `gitleaks git --redact --log-opts=--all .` |

The recorded numbers are in [baseline.md](baseline.md).

## Rules
- Do not skip a test, switch off an axe rule or add a retry to make a run pass.
- Browser tests use a stand-in for Supabase with invented records. A call to the real project fails the test.
- When a library in `js/vendor` is replaced, update its version in `tests/vendor/package.json`.

## Limits
- Only Chromium is tested. Safari, Firefox and Edge are not.
- The stand-in does not prove that a real sign-in works.
- axe finds only part of accessibility problems; keyboard and screen reader checks are still manual.
- Live AI answers and map images are not tested.

## Removing these checks
Revert the pull request. The website does not depend on any of these files.
