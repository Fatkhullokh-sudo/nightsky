-- Blogger platforms, several channels per blogger, and bus advertising. Run after 004.
alter table public.listings
  add column platform text not null default ''
    check (platform in ('', 'Instagram', 'Telegram', 'YouTube', 'TikTok'));
alter table public.listings drop constraint listings_channel_check;
alter table public.listings add constraint listings_channel_check
  check (channel in ('Billboard', 'Bus', 'Telegram', 'Blogger', 'TV', 'Radio'));

create table public.social_channels (
  id bigint generated always as identity primary key,
  partner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('Instagram', 'Telegram', 'YouTube', 'TikTok')),
  link text not null check (link ~* '^https?://' and length(link) <= 200),
  followers int not null default 0 check (followers >= 0)
);
alter table public.social_channels enable row level security;
create policy "channels: read" on public.social_channels for select to authenticated
  using (partner_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = partner_id and p.approved));
create policy "channels: partner adds" on public.social_channels for insert to authenticated
  with check (partner_id = auth.uid() and public.my_role() = 'partner');
create policy "channels: owner removes" on public.social_channels for delete to authenticated
  using (partner_id = auth.uid());
revoke all on public.social_channels from anon, authenticated;
grant select, insert, delete on public.social_channels to authenticated;
