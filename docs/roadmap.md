# Roadmap

- [x] v0: planner, rule-based creative checklist, lift calculator (simulated data)
- [x] v1: save campaigns (in the browser)
- [x] v2: media owner listings (example data)
- [x] v3: order flow (simulated in the browser)
- [ ] Shared accounts for advertisers and media owners (backend and database)
- [ ] v4: first real integration (Telegram Ads read-only scaffold added; awaiting deployment, credentials and a successful API round-trip)
- [ ] v5: trained creative scoring model, once there is real performance data


## Telegram Ads integration status (read-only)

- [x] Add an authenticated Supabase Edge Function with a fixed allowlist of Telegram read methods.
- [x] Encrypt each user's Telegram Ads API token with AES-256-GCM before database storage.
- [x] Add a private credential table with RLS enabled and no browser-client policies.
- [x] Add an account page for account balance and up to 50 ads.
- [x] Add unit tests for response normalization.
- [x] Test the Edge Function code and page error states against stand-ins (no real Telegram call).
- [ ] Apply migration 006 and deploy the Edge Function in the Supabase project.
- [ ] Configure the stable `TELEGRAM_ADS_ENCRYPTION_KEY` secret.
- [ ] Verify a real eligible Telegram advertiser token and successful account + ads API responses.
- [ ] Add read-only statistics history and pagination after the first real round-trip is confirmed.

The integration is not yet live. No Telegram account token was available during implementation, so no successful external API call is claimed.
