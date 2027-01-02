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
