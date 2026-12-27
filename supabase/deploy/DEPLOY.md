# Deploying updates 009 and 010

Nothing here runs by itself. Each step marked **approval** needs a yes first.

## Before
1. Export your data and pass the restore test (see the recovery guide).
2. Avoid importing while deploying.

## Order
1. **Approval:** merge PR #5. The site then works with the old database. Files with a Campaign ID column, or a non-USD currency, are refused until step 2.
2. Wait 10 minutes, reload the site without cache, and import one small USD file without a Campaign ID column.
3. **Approval:** run `009_010_deploy.sql` once (Supabase SQL Editor, whole file). It is one transaction: both updates happen, or neither.
4. Check:
   ```sql
   select column_name from information_schema.columns where table_name = 'ad_stats' and column_name in ('campaign_id','currency','campaign_key');  -- 3 rows
   select conname from pg_constraint where conrelid = 'public.ad_stats'::regclass and contype = 'u';  -- ad_stats_identity_key
   select tgname from pg_trigger where tgname = 'ad_stats_guard';  -- 1 row
   ```
5. Run the signed-in browser test with test files.

## During the update
The file locks `ad_stats`. Imports and statistics loads wait until it finishes. If the lock isn't free within 5 seconds it gives up and changes nothing; run it again. An import that started on the old database fails with an error and saves nothing; import again.

## Rollback
- **Both:** run `009_010_rollback.sql`. It removes 010 first, then 009, in one transaction.
- It refuses, changing nothing, if campaign IDs or currencies are stored. Export those rows, delete them, then run it again.
- **Guard only:** run `../010_rollback.sql`.
- Never run `009_rollback.sql` while the guard exists (it refuses).
- Keep PR #5 on the site: it works with both versions. Never go back to the older import code while 009 is applied.

## Known limits
- Rows imported before step 3 have no ID. A later file with IDs for the same campaign name is refused until that source is deleted and imported again.
- Renaming a campaign in a file without IDs starts a separate campaign.
- Two imports of the same day in the same currency both succeed; the later numbers stay.
