# Feature checklist (from the two product briefs)

## Done
- One grouped, collapsible sidebar; drawer on phones; one page title per screen
- Marketplace: search, filters, sorting, saved, compare, basket, 30 sample placements
- Map with clustering, city, price and channel filters, sample calendar, add to campaign
- Creative studio with mockups, drafts, export and practice approval
- Simulated multi-platform campaign manager
- Connect your own AI
- Accounts, orders, chat, requests, notifications, referrals, analytics (Supabase)
- English, Uzbek, Russian; light and dark themes

## Not done yet
- Media planner form (objective, audience, city, duration) with a rule-based demo mode
- Advertiser and media owner dashboards: calendar, downloadable reports, listing editing, availability
- Administrator dashboard (needs a new role and database rules)
- Order stages: rejection, order history, disputes
- Demo accounts and reset-demo-data
- Illustrations replaced by real pictures and video
- One visual system across all pages; toasts and confirmation dialogs as shared parts
- Screenshots and architecture and database diagrams in the README

## Choices
- The account screens stay in live.html instead of separate advertiser, owner, messages and advisor pages, to avoid two versions of one screen.
- No build step or framework, so there is no production build.
