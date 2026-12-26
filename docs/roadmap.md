# Roadmap

NightSky is a portfolio-stage advertising marketplace and cross-channel campaign workspace. The current website is a working prototype; it is **not yet a production ad-buying platform**.

## Implemented in the repository

- [x] Core planning utilities: budget allocation, fees, creative checklist and lift calculator (the latter two use rules/simulated inputs, not trained models).
- [x] Marketplace and media-owner order workflow, including Supabase-backed accounts, profiles, orders, chat and request-board features.
- [x] Site-wide navigation, language/theme settings and notification surfaces.
- [x] Analytics page that combines NightSky order records with user-imported CSV exports and UTM link creation.
- [x] AI advisor scaffold using Supabase Edge Functions and configurable server-side provider secrets.
- [x] Bring-your-own-AI (BYOAI) connection from the browser: Gemini, OpenAI, Anthropic, Ollama, LM Studio and OpenAI-compatible endpoints. Users supply their own provider credentials.
- [x] Campaign manager UI for Google Ads, Meta Ads, Telegram Ads, Yandex Direct and NightSky placements.
- [x] Advertising placement map and creative studio.

## Important current limitations

- [ ] **No live ad-platform integration exists.** The campaign manager's platform connections, delivery, spend, clicks and conversions are simulated in the browser. The Connect/Disconnect controls do not perform OAuth or connect to advertising accounts.
- [ ] The placement map, placement owners, audiences, prices and availability are sample data.
- [ ] The creative studio stores drafts in the browser; its approval flow is a practice run.
- [ ] Analytics imports CSV files; it does not fetch reports directly from Google, Meta, Yandex or Telegram APIs.
- [ ] Supabase authentication, database policies and order flows still need end-to-end testing against the deployed project in a real browser.
- [ ] Payment is simulated. There is no live payment provider.
- [ ] No complete admin console, file-upload moderation pipeline or production abuse/reporting workflow is present.
- [ ] The browser BYOAI connection stores the user's key in browser storage when they choose to remember it. This is not a secure team credential vault and must not be used on shared devices.

## Next milestones

### 1. Stabilise the prototype

- [ ] Run the existing automated tests and add missing regression tests for campaigns, CSV import, AI provider request construction and inventory filtering.
- [ ] Test all primary routes on mobile and desktop; check navigation, keyboard access, form labels, focus states and error states.
- [ ] Verify Supabase sign-up, sign-in, password reset, row-level security and order lifecycle against the deployed configuration.
- [ ] Fix any release-blocking defects before adding live integrations.
- [ ] Update setup documentation and clearly label demo data throughout the UI.

### 2. Build the real multi-account integration foundation

- [ ] Define a provider adapter contract so each advertising network has a separate implementation behind one campaign interface.
- [ ] Add a server-side account-connection model: provider, external account ID, display name, owner, scopes, connection status, token expiry and last sync.
- [ ] Implement OAuth state validation, callback handling, encrypted token storage and revocation. Never store ad-platform refresh tokens or client secrets in browser storage or static frontend code.
- [ ] Choose one first integration only after developer access, OAuth credentials and API approval are available.
- [ ] Start with read-only account/campaign reporting; add campaign creation and budget changes only after permissions, validation and explicit user confirmation are in place.
- [ ] Add audit logs, per-account permissions, rate-limit handling, retries and clear disconnected/expired states.

### 3. Add channels incrementally

- [ ] Integrate and test one provider end-to-end before adding the next.
- [ ] Add additional providers through the adapter contract (for example Google Ads, Meta Ads, TikTok Ads, Yandex Direct and Telegram Ads), subject to each provider's API access and approval requirements.
- [ ] Support multiple accounts per provider and account switching.
- [ ] Normalise campaign, spend, impression, click and conversion metrics with source and currency metadata.
- [ ] Clearly distinguish live API data, imported data and simulated demo data in every report.

### 4. Production readiness

- [ ] Add real payment processing only after legal, tax, refund and dispute workflows are defined.
- [ ] Add media-owner verification, admin review tools, content moderation and secure media uploads.
- [ ] Add monitoring, backups, incident response, privacy/terms review and operational support.
- [ ] Train a creative scoring model only after sufficient consented, representative real performance data exists.

## Release rule

A feature must not be described as a live integration unless it has completed provider authentication and a real API round-trip in a test account. Demo mode must remain available and visibly labelled.