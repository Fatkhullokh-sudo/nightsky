# NightSky

One screen to run ad campaigns across several platforms, plus a marketplace for billboards, buses, TV, radio and bloggers in Uzbekistan. A portfolio project.

**[Try the campaign manager](https://fatkhullokh-sudo.github.io/nightsky/campaigns.html)** (no account needed) · [Home page](https://fatkhullokh-sudo.github.io/nightsky/)

## Campaign manager
- Connect platforms, split one daily budget across them, pause and resume
- Compare spend, click rate, cost per click and cost per conversion
- A rule-based suggestion for moving budget

**The multi-platform campaign simulator remains simulated for Google Ads, Meta Ads, Telegram Ads and Yandex Direct.** Nothing is sent to those networks from `campaigns.html`; its numbers are made up for practice. The separate Telegram Ads connection page (`telegram.html`) is included in this branch and is not on the public website until the branch is merged. It requires the Supabase migration, Edge Function deployment, encryption secret and real credential validation before release. It is not considered live until Telegram accepts a real account token.

## Telegram Ads read-only integration

- `telegram.html` is a separate account connection page. It verifies the advertiser API token with Telegram, stores it encrypted server-side, and reads the current account plus up to 50 ads.
- The Edge Function accepts only `getCurrentAccount` and `getAdsList`; it has no write, budget, create, pause or delete actions.
- The integration requires the SQL migration and Edge Function deployment described in the [Telegram deployment guide](docs/telegram-deploy.md). A successful real API round-trip is still required before describing a user account as connected.

## What it shows
- Front end in plain HTML, CSS and JavaScript, with English, Uzbek and Russian and a night mode
- Supabase: sign-in, Postgres row-level security and an Edge Function that can use several AI services
- Unit tests with `node --test`

**Status:** accounts and orders are real database records, payment is simulated.

## Problem
- One campaign can involve many separate vendors
- Booking is often manual
- No single report across channels

## What the website does
- Listings for billboards, buses, TV, radio, Telegram and bloggers
- Orders with review, approval, simulated payment and proof
- Chat, a request board for small budgets, profiles and statistics

## Accounts
`live.html` has sign-up, login and shared orders on Supabase. See [backend setup](docs/backend-setup.md). Payment is simulated.

## Run it
`index.html` is the home page and `live.html` holds log in, sign up and the account pages. No installation needed.

Tests (Node 18+): `node --test`

## Market (founder's own estimates, not independently verified)
TAM $150M (Uzbekistan ad market), SAM $60M (digital, TV, DOOH), SOM $3M (5% of SAM).

## Roadmap
See [docs/roadmap.md](docs/roadmap.md).

## Founder
Fatkhullokh Xabibullaev

## Map and creative studio

- [Map](https://fatkhullokh-sudo.github.io/nightsky/map.html): 30 sample placements in 8 cities, clustered markers, filters, a sample availability calendar and "Add to campaign", which fills the same basket as the marketplace. Built with Leaflet and OpenStreetMap tiles.
- [Creative studio](https://fatkhullokh-sudo.github.io/nightsky/studio.html): upload a picture or video, edit text, preview on a billboard, bus, screen or Telegram post, download a PNG and keep drafts in the browser. Approval there is a practice run.

All placement names, owners, prices, audiences and availability are invented.

## Connect your own AI

Press **Connect AI** on any page. Choose Google Gemini, ChatGPT (OpenAI), Claude, Ollama, LM Studio or any OpenAI-compatible server. The browser calls that AI directly; the key stays in the browser and is not sent to NightSky. The AI is used on the campaigns page and in the AI advisor.

- Cloud AIs need an API key. A chat app subscription is not an API key.
- Ollama: start it with `OLLAMA_ORIGINS=https://fatkhullokh-sudo.github.io`.
- LM Studio: start the local server and switch on CORS.
- Chrome and Edge ask for local network access before a website can reach your computer. Safari and iPhones block it.

## Contacts, notifications, settings, analytics and AI advisor

- Profiles have a phone number and Telegram username. Each person chooses under **Settings** whether others see them.
- The **Notifications** button lists order changes, chat messages and (for media owners) new requests while the site is open.
- Orders and requests can be searched and filtered.
- **Settings** switches between English, Uzbek and Russian, and between night and light mode. The translations in `js/i18n.js` need a native speaker's check.
- **Analytics** combines paid NightSky orders with CSV reports from Google Ads, Meta Ads, Yandex Direct, Google Analytics and Yandex Metrica, and builds tracking links. It does not connect to those services directly.
- **AI advisor** runs in `supabase/functions/advisor` and can use different AI services. To switch it on, add secrets in the Supabase dashboard under Edge Functions, Secrets, then ask a question while signed in. No code change is needed.

  | Service | `AI_PROVIDER` | `AI_API_KEY` | `AI_MODEL` | `AI_BASE_URL` |
  | --- | --- | --- | --- | --- |
  | Google Gemini | `gemini` | your key | optional, default `gemini-3.8-flash` | not used |
  | Anthropic | `anthropic` | your key | optional, default `claude-haiku-5-5` | not used |
  | OpenAI | `openai` | your key | required | not used |
  | Any OpenAI-style service | `custom` | your key | required | required, starts with `https://` |

  Each signed-in person gets 20 questions a day. Questions and listing details are sent to the service you choose; free plans may use them for training. Never put a key in this repository, the website files or a chat. Without a key, the page shows a simple calculation from listed prices.

Database changes: `supabase/006_contacts_analytics.sql`.

## Placements page and referral links

- `market.html`: browse, filter, sort, compare, save and add placements to a basket, then send one ad for review. Visitors see example placements; signed-in people see real listings.
- Pictures are drawn by `js/media.js`. Add your own photo or video paths there.
- `info.html` holds About, Contact, Questions, Delivery, Privacy and Terms. The privacy policy and terms are drafts for a lawyer to check.
- **Referrals** (account menu): media owners create links that go through `go.html`; visits are counted. Database: `supabase/007_referrals.sql`. Counts can be inflated by anyone who opens a link repeatedly from different browsers, so do not use them for payment without more checks.
