-- Undoes 009. It refuses to run if the old rule could no longer hold, so no row is ever dropped or merged.
begin;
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
commit;
