# Backend setup (Supabase)

The existing Supabase project is configured in `js/config.js`. For a new project, apply the schema and migrations in order. The Telegram Ads integration adds migration `006_telegram_ads_connections.sql` and the `telegram-ads` Edge Function.

1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it once. Then do the same with `002_partner_approval.sql`, `003_formats_chat_requests.sql`, `004_profiles.sql` and `005_platforms_bus.sql`.
3. Note the **Project URL** and the **publishable (anon) key**. These are made to be public.
4. Put both in `js/config.js`. In **Authentication > URL Configuration**, set the Site URL to your `live.html` address.
5. To approve a partner, open **Table Editor > profiles** and set `approved` to true.
6. For password reset, add the `live.html` address under **Authentication > URL Configuration > Redirect URLs**.
7. Never share or commit the **secret / service_role key** or the database password.

## What the database enforces
- Each side can only make its own workflow steps
- Price is calculated by the database, not the browser
- Partners do not see drafts; strangers do not see other people's orders
- An Uzbek text is required before review

## Not done yet
- `live.html` uses this database; sign-up and login have not yet been tried in a real browser
- The keyword checker runs only in the browser
- Payment is a button, not a real payment
- Audience figures are typed in by owners and not verified
- Chat and requests are not moderated
- No file uploads; ads use links
- Partners are approved by hand; there is no admin screen


## Telegram Ads read-only connection

The Telegram integration uses the advertiser API at `https://promoteapi.telegram.org`. API access is account-dependent; the API token is available only to eligible accounts under [Telegram Ads → Account → API](https://ads.telegram.org/account/api). Treat it as a full-control secret even though NightSky exposes read-only operations.

1. Run `supabase/006_telegram_ads_connections.sql` in the Supabase SQL Editor after migrations 001–005.
2. Deploy the Edge Function from the repository root: `supabase functions deploy telegram-ads`.
3. In **Supabase → Edge Functions → Secrets**, set `TELEGRAM_ADS_ENCRYPTION_KEY` to a securely generated, stable Base64-encoded 32-byte key (for example, generate it once with `openssl rand -base64 32`). Store the key in your password manager. Do not commit it, put it in `js/config.js`, or regenerate it casually: existing encrypted credentials cannot be decrypted after key rotation.
4. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Verify these defaults exist; never expose the service-role key to the browser.
5. Sign in to NightSky, open `telegram.html`, and paste an API token from an eligible Telegram Ads account. NightSky first calls Telegram's `getCurrentAccount`; it stores the encrypted token only after Telegram accepts it.
6. Refresh to read the current account and up to 50 ads. The only Telegram methods implemented are `getCurrentAccount` and `getAdsList`.

Telegram documents its advertiser workflow behind account login; the independent [TeleAd client reference](https://elimeshi1.github.io/TeleAd/client/) documents the `getCurrentAccount` and `getAdsList` method contracts and the `promoteapi.telegram.org` endpoint. TeleAd is an independent, non-Telegram library.

The token itself is powerful and must be treated as a full-control credential. The token is encrypted with AES-256-GCM in the Edge Function. The table has RLS enabled and no client policies; only the service role can access it. Disconnect deletes the encrypted token from NightSky. For immediate revocation, also revoke the token in Telegram Ads.

**Validation status:** source-level and unit tests can validate the application logic, but a real Telegram API round-trip cannot be completed without an eligible advertiser account token and a deployed Edge Function. Do not mark the integration live until the connected page shows account data returned by Telegram.
