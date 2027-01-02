# Progress

## 3B.1 Campaigns table (31 Dec 2026)

Done: table with search, platform and status filters, sorting, per-platform details row,
pause, resume and delete; Uzbek and Russian text.
Files: campaigns.html, js/campaigns.js, css/campaigns.css, js/i18n.js, tests/browser/campaigns.spec.js.

Open:
- Only practice campaigns. Imported report data is not listed here yet.
- No pagination, date filter or "last updated" (practice data has no dates).
- Phone layout still scrolls sideways (3B.3).
- Unfinished Overview work is uncommitted on the local branch feat/phase-3-4-overview.

## 3B.2 Campaign details drawer (1 Jan 2027)

Done: a right-side drawer replaces the expandable row. Summary, performance, per-platform
numbers and switches, Pause/Resume and Delete. Full screen on phones. en/uz/ru, light/dark.
Files: campaigns.html, js/campaigns.js, css/campaigns.css, js/i18n.js, tests/browser/campaigns.spec.js.

Open:
- The drawer repeats the existing practice data only; no activity history or "last updated".
- The Overview work is saved on feat/phase-3-4-overview (unfinished, site check fails).

## 3B.3 Campaign cards on narrow screens (1 Jan 2027)

Done: when the list is narrower than 48rem (phones and 768px tablets), rows become cards with
Pause/Resume, Details and Delete. The desktop table is unchanged. Tested at 320, 375, 390, 768px.
Files: js/campaigns.js, css/campaigns.css, tests/browser/campaigns.spec.js.

Open: filters take much of a phone screen; no pagination, date filter or imported campaigns.

## 3B.4a Analytics data accuracy (2 Jan 2027)

Done: all imported rows are read and saved (batches of 1,000); campaigns are grouped by source
and name; imported amounts show "Currency not recorded"; costs are never added across sources.
No database change. Files: js/reports.js, live.html, css/account.css, js/i18n.js, tests.

Open:
- Imports from one source are assumed to share a currency. Files do not say.
- Same-named campaigns within one source still merge (needs campaign IDs, migration 009).
- With "All sources", CTR includes NightSky orders, which have views but no click tracking.
- Campaign table shows the top 20 by clicks. Mobile filter optimization is not done.

## 3B.4a.1 Analytics accuracy (2 Jan 2027)

Done: CTR leaves out NightSky orders and web analytics sources, shows "Not available" when unknown;
imported money is totalled only for one source from one file, with a "Cost by report" table;
campaign IDs in a file keep same-named campaigns apart; the top-20 table says how it is sorted.
No database change. Files: js/reports.js, live.html, js/i18n.js, tests.

Open (needs migration 009 or later work):
- The file of each row is remembered only in the browser that imported it. Elsewhere totals are hidden.
- One file holding several accounts or currencies cannot be detected.
- Campaigns with the same name and no ID column merge; across files they are matched by name.
- A campaign name gets "(ID ...)" only when its file has two IDs for it. Delete that source's data
  before re-importing, or the older merged row stays and is counted twice.
- A file without a clicks column from an ad platform reads as 0% CTR (the table stores 0).
- Mobile filter optimization is not done.

## 3B.4b Analytics presentation (2 Jan 2027)

Done: platform comparison, daily chart with labels, gaps for missing days and a values table,
"Not available" instead of blanks, empty states, Reset filters, cards on narrow screens.
Files: live.html, js/reports.js, css/account.css, js/i18n.js, tests/browser/analytics.spec.js.

Open: limitations of 3B.4a.1 still apply. The chart shows the last 60 days at most. No custom
date range. Many "Not available" tiles when several reports are in view.

## 3B.5a Shared money and metric rules (2 Jan 2027)

- js/metrics.js holds the rules for sources, money, dates and paging. Analytics uses it, and
  Overview must use it too.
- Order amounts are never added to imported spend, and imported amounts are not added across
  files. A media owner's order money is shown as order income, not cost.
- Ad impressions, page views and listing views are separate numbers. So are ad conversions,
  analytics events and leads. Google Analytics and Yandex Metrica are left out of ad CTR
  (Yandex Direct is an advertising platform and stays in).
- A column missing from a file shows "Not available", not 0.
- An order with no payment record has no payment date: it appears only under All time.
  Days are counted in Asia/Tashkent.
- Orders and imported rows are read page by page, so nothing stops at 1,000.
- Order amounts are labelled as before the 5% fee and as marked paid, not confirmed.
- No database migration. Production data was not touched.

Open:
- File names and missing columns are remembered only in the browser that imported the file.
  Elsewhere, older rows with a missing column look like 0.
- Several accounts or currencies inside one file cannot be detected (no currency column).
- Campaigns with the same name and no ID are merged. "Other" counts as advertising.
- A listing view or lead count of 0 may mean the owner never entered it.
- Imported dates are taken as the file gives them. Listings are not read page by page.
- Not tried against real Supabase data. CI does not run the campaigns or analytics specs.
