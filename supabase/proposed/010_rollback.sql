-- Undoes 010. Run this before 009_rollback.sql, because the guard reads the columns 009 adds.
begin;
drop trigger ad_stats_guard on public.ad_stats;
drop function public.guard_ad_stats();
commit;
