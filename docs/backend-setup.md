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

Follow [telegram-deploy.md](telegram-deploy.md). The connection is not live until a real account has been tested there.
