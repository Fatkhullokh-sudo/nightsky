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
