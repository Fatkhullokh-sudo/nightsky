-- Editable profiles. Run after 003.
alter table public.profiles
  add column city text not null default '' check (length(city) <= 80),
  add column bio text not null default '' check (length(bio) <= 500),
  add column link text not null default '' check (link = '' or (link ~* '^https?://' and length(link) <= 200));

-- Approved media owners are public to signed-in users. Others stay private.
create policy "profiles: read approved partners" on public.profiles for select to authenticated
  using (role = 'partner' and approved);
create policy "own profile: edit" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- Role and approval are deliberately not in this list.
grant update (name, city, bio, link) on public.profiles to authenticated;
