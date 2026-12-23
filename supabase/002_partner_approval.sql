-- Run after schema.sql. New partners must be approved by you before they can list anything.
alter table public.profiles add column approved boolean not null default false;

drop policy "own profile: create" on public.profiles;
create policy "own profile: create" on public.profiles for insert to authenticated
  with check (id = auth.uid() and approved = false);

drop policy "listings: partner adds" on public.listings;
create policy "listings: partner adds" on public.listings for insert to authenticated
  with check (partner_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'partner' and p.approved));

-- Trigger functions are not meant to be called directly.
revoke execute on function public.new_order(), public.guard_order() from public, anon, authenticated;
revoke execute on function public.my_role(), public.owns_listing(bigint) from public, anon;
grant execute on function public.my_role(), public.owns_listing(bigint) to authenticated;
