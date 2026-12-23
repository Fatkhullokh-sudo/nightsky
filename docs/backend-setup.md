# Backend setup (Supabase)

1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it once.
3. Note the **Project URL** and the **publishable (anon) key**. These are made to be public.
4. Never share or commit the **secret / service_role key** or the database password.

## What the database enforces
- Each side can only make its own workflow steps
- Price is calculated by the database, not the browser
- Partners do not see drafts; strangers do not see other people's orders
- An Uzbek text is required before review

## Not done yet
- `app.html` still saves to the browser; it is not connected to this database
- The keyword checker runs only in the browser
- Payment is a button, not a real payment
- No file uploads; ads use links
- Anyone who signs up can register as a partner; verify partners before real use
