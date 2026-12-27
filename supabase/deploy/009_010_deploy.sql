-- Updates 009 and 010 in one transaction: both happen, or neither. Built from those two files.
begin;
set local lock_timeout = '5s';  -- give up, changing nothing, rather than queue behind a long request
lock table public.ad_stats in access exclusive mode;  -- imports and page loads wait until commit
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.ad_stats'::regclass and conname = 'ad_stats_user_id_source_day_campaign_key')
     or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ad_stats' and column_name in ('campaign_id', 'currency', 'campaign_key')) then
    raise exception 'ad_stats is not in the expected state before 009. Nothing was changed.';
  end if;
end $$;
-- 009
alter table public.ad_stats
  add column campaign_id text not null default '' check (length(campaign_id) <= 100),
  add column currency text not null default '' check (currency = '' or currency ~ '^[A-Z]{3}$');  -- '' means unknown
-- One campaign is its ID when the file has one, otherwise its name.
alter table public.ad_stats
  add column campaign_key text generated always as
    (case when campaign_id <> '' then 'id:' || campaign_id else 'name:' || campaign end) stored;
alter table public.ad_stats drop constraint ad_stats_user_id_source_day_campaign_key;
alter table public.ad_stats add constraint ad_stats_identity_key unique (user_id, source, day, campaign_key);
-- 010
-- Let the guard find "the same name, identified the other way" without reading the whole source.
-- Without them a large reimport runs past the 8 second limit for signed-in requests.
create index ad_stats_named_idx on public.ad_stats (user_id, source, campaign) where campaign_id = '';
create index ad_stats_with_id_idx on public.ad_stats (user_id, source, campaign) where campaign_id <> '';
create function public.guard_ad_stats() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Writes to one person's source take turns, so the second one sees what the first one saved.
  -- The queries below run after the lock, and in READ COMMITTED they see committed rows.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || '|' || new.source, 0));
  if tg_op = 'UPDATE' and old.currency <> '' and new.currency <> old.currency then
    raise exception 'This day is already stored in %. Nothing was imported.', old.currency using errcode = 'check_violation';
  end if;
  -- Two separate queries, so each one can use its own small index.
  if (new.campaign_id = ''
        and exists (select 1 from ad_stats s where s.user_id = new.user_id and s.source = new.source and s.campaign = new.campaign
                    and s.campaign_id <> '' and (tg_op = 'INSERT' or s.id <> old.id)))
     or (new.campaign_id <> ''
        and exists (select 1 from ad_stats s where s.user_id = new.user_id and s.source = new.source and s.campaign = new.campaign
                    and s.campaign_id = '' and (tg_op = 'INSERT' or s.id <> old.id))) then
    raise exception '"%" is stored both with and without a campaign ID. Nothing was imported.', new.campaign using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.guard_ad_stats() from public, anon, authenticated;
create trigger ad_stats_guard before insert or update on public.ad_stats
  for each row execute function public.guard_ad_stats();
notify pgrst, 'reload schema';
commit;
