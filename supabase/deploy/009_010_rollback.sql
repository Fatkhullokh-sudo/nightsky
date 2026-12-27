-- Undoes 010, then 009, in one transaction. If 009 cannot be undone safely, 010 stays too.
begin;
set local lock_timeout = '5s';  -- give up, changing nothing, rather than queue behind a long request
lock table public.ad_stats in access exclusive mode;  -- imports and page loads wait until commit
-- 010
drop trigger ad_stats_guard on public.ad_stats;
drop function public.guard_ad_stats();
drop index public.ad_stats_named_idx, public.ad_stats_with_id_idx;
-- 009
do $$ begin
  if exists (select 1 from pg_trigger where tgrelid = 'public.ad_stats'::regclass and tgname = 'ad_stats_guard') then
    raise exception 'Undo 010 first: its guard reads the columns this would remove.';
  end if;
  if exists (select 1 from public.ad_stats group by user_id, source, day, campaign having count(*) > 1) then
    raise exception 'ad_stats holds same-named campaigns with different IDs; export or delete them before undoing 009';
  end if;
  if exists (select 1 from public.ad_stats where campaign_id <> '' or currency <> '') then
    raise exception 'ad_stats holds campaign IDs or currencies; undoing 009 would lose them';
  end if;
end $$;
alter table public.ad_stats drop constraint ad_stats_identity_key;
alter table public.ad_stats drop column campaign_key, drop column campaign_id, drop column currency;
alter table public.ad_stats add constraint ad_stats_user_id_source_day_campaign_key unique (user_id, source, day, campaign);
notify pgrst, 'reload schema';
commit;
