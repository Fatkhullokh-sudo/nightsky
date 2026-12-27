-- Imported statistics: remember each campaign's own ID and the currency of its money.
-- Adds columns only; no rows are changed or removed. Run once, after 007.
begin;
alter table public.ad_stats
  add column campaign_id text not null default '' check (length(campaign_id) <= 100),
  add column currency text not null default '' check (currency = '' or currency ~ '^[A-Z]{3}$');  -- '' means unknown
-- One campaign is its ID when the file has one, otherwise its name.
alter table public.ad_stats
  add column campaign_key text generated always as
    (case when campaign_id <> '' then 'id:' || campaign_id else 'name:' || campaign end) stored;
alter table public.ad_stats drop constraint ad_stats_user_id_source_day_campaign_key;
alter table public.ad_stats add constraint ad_stats_identity_key unique (user_id, source, day, campaign_key);
commit;
