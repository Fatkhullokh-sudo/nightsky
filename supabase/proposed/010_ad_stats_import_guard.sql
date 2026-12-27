-- PROPOSAL. Not applied anywhere. Needs 009 first (008 is reserved by another branch).
-- The database refuses what the browser check cannot stop when two imports run at once:
--   * replacing a stored currency with another one, or with unknown;
--   * one campaign name in a source being identified both by ID and only by name.
begin;
create function public.guard_ad_stats() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Writes to one person's source take turns, so the second one sees what the first one saved.
  -- The queries below run after the lock, and in READ COMMITTED they see committed rows.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || '|' || new.source, 0));
  if tg_op = 'UPDATE' and old.currency <> '' and new.currency <> old.currency then
    raise exception 'This day is already stored in %. Nothing was imported.', old.currency using errcode = 'check_violation';
  end if;
  if exists (select 1 from ad_stats s where s.user_id = new.user_id and s.source = new.source
             and s.campaign = new.campaign and (s.campaign_id = '') <> (new.campaign_id = '')
             and (tg_op = 'INSERT' or s.id <> old.id)) then
    raise exception '"%" is stored both with and without a campaign ID. Nothing was imported.', new.campaign using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.guard_ad_stats() from public, anon, authenticated;
create trigger ad_stats_guard before insert or update on public.ad_stats
  for each row execute function public.guard_ad_stats();
commit;
