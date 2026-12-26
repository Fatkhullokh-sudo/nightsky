# Deploy and test the Telegram Ads connection

Read-only: NightSky reads the account and its ads. It cannot create, edit, pause or fund anything.

**Status: not live.** It is live only after step 5 shows data that Telegram returned for your account.

**Never paste the API token, your password or the encryption key into a chat, a file in this repository or `js/config.js`.**

## Before you start
- A Telegram Ads account where **Account → API** exists at https://ads.telegram.org/account/api. Not every account has it. Without it you cannot do step 5.
- A NightSky login (the account you create on `live.html`).
- Access to your Supabase project: https://supabase.com/dashboard/project/rquajfqajkwkwqinduah

## 1. Create the database table
1. In Supabase, open **SQL Editor** and click **New query**.
2. Open `supabase/006_telegram_ads_connections.sql` on the `feat/telegram-ads-readonly` branch, copy all of it and paste it.
3. Click **Run**. You should see "Success. No rows returned".
4. Open **Table Editor**. `telegram_ads_connections` should be listed with RLS enabled.

(`006_contacts_analytics.sql` has the same number. They are separate files; run only the Telegram one.)

## 2. Set the encryption secret
1. In your browser press **F12**, open **Console**, paste this line and press Enter. It runs only on your computer.
   ```js
   btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
   ```
2. Copy the result without the quote marks and save it in a password manager.
3. In Supabase open **Edge Functions → Secrets**. Add the name `TELEGRAM_ADS_ENCRYPTION_KEY`, paste the value and save.

Keep this value. If you change it, saved tokens can no longer be read and everyone must reconnect.

## 3. Deploy the function
1. Open **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly `telegram-ads`.
3. Delete the sample code. Paste all of `supabase/functions/telegram-ads/index.ts` from the same branch.
4. Click **Deploy function**.

With the Supabase CLI instead: `supabase functions deploy telegram-ads --project-ref rquajfqajkwkwqinduah`.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are supplied by Supabase. Check that they are listed under Secrets.

## 4. Check the website settings
`js/config.js` must contain your project URL and the **publishable** key. It already does. Never put a secret or service_role key there.

The public website is built from `main`, so it does not have this page yet. Test on your own computer:
1. Download https://github.com/Fatkhullokh-sudo/nightsky/archive/refs/heads/feat/telegram-ads-readonly.zip and unzip it.
2. Open a terminal in the unzipped folder and run `python -m http.server 8080` (Python from https://python.org). Leave it running.
3. Open http://localhost:8080/live.html#login and log in.

Use `localhost:8080` exactly. The function refuses other addresses except `localhost:5500`, `127.0.0.1` on those two ports, and the public website. Opening the file by double-clicking does not work.

## 5. Test with your real account
1. Open http://localhost:8080/telegram.html.
2. Copy the token from Telegram Ads and paste it into the field on this page only. Click **Verify and connect**.
3. Check each item against the Telegram Ads website:

| Check | Expected |
| --- | --- |
| Account name, currency, balance | Same as in Telegram Ads |
| Ads table | Same ads and statuses (up to the first 50) |
| **Refresh data** | "Last checked" time changes |
| Table Editor → `telegram_ads_connections` | Your token is not readable there |
| **Disconnect** | Figures disappear and the row is deleted |
| Connect with a made-up 30-character value | "Telegram rejected this token" |

4. If anything differs, note the message on screen and the line in **Edge Functions → telegram-ads → Logs**. Do not copy the token.

When you finish testing, you can revoke the token in Telegram Ads.

## Messages and what to do
| Message | Do this |
| --- | --- |
| Server function could not be reached | Step 3: check the name `telegram-ads`. Check the address in step 4. |
| Not configured by the administrator | Step 2: the secret is missing or is not 32 bytes. |
| Session has ended, straight after logging in | In the function's details turn **Verify JWT** off and deploy. The function still checks your login itself. |
| Could not securely save or read | Step 1 was not run. |
| Telegram rejected this token | Copy the token again, or create a new one. |
| Telegram Ads returned an API error | Check that API access is enabled for the account. |

## How far this has been tested
Automated tests use a stand-in Supabase and a stand-in Telegram. The request format was compared with the independent clients [TeleAd](https://github.com/Elimeshi1/TeleAd) and [telegram-ads-mcp](https://github.com/furkankoykiran/telegram-ads-mcp), because Telegram's reference (https://ads.telegram.org/docs/api) needs an advertiser login. No real Telegram call has been made.
