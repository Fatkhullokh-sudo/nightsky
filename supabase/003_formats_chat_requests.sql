-- Ad formats and time slots, chat, and the request board. Run after 002.
alter table public.listings
  add column format text not null default '',
  add column time_slot text not null default '',
  add column audience int not null default 0 check (audience >= 0);

create table public.ad_requests (
  id bigint generated always as identity primary key,
  advertiser_id uuid not null default auth.uid() references public.profiles (id),
  advertiser_name text not null default '',
  title text not null check (btrim(title) <> '' and length(title) <= 120),
  details text not null default '' check (length(details) <= 1000),
  audience_wanted text not null default '' check (length(audience_wanted) <= 200),
  budget numeric(12,2) not null check (budget > 0),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create table public.messages (
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings (id),
  advertiser_id uuid not null references public.profiles (id),
  sender uuid not null default auth.uid(),
  sender_name text not null default '',
  body text not null check (btrim(body) <> '' and length(body) <= 1000),
  at timestamptz not null default now()
);

create function public.stamp_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select name into new.advertiser_name from profiles where id = new.advertiser_id;
  return new;
end $$;
create trigger stamp_request before insert on public.ad_requests
  for each row execute function public.stamp_request();

create function public.stamp_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select name into new.sender_name from profiles where id = new.sender;
  new.at := now();
  return new;
end $$;
create trigger stamp_message before insert on public.messages
  for each row execute function public.stamp_message();

create function public.is_approved_partner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'partner' and approved) $$;

-- A media owner may write only to someone who wrote first or has an open request.
create function public.partner_may_write(l bigint, a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.owns_listing(l) and (
    exists (select 1 from messages where listing_id = l and advertiser_id = a and sender = a)
    or exists (select 1 from ad_requests where advertiser_id = a and status = 'open'))
$$;

alter table public.ad_requests enable row level security;
alter table public.messages enable row level security;

create policy "requests: read" on public.ad_requests for select to authenticated
  using (advertiser_id = auth.uid() or (status = 'open' and public.is_approved_partner()));
create policy "requests: advertiser adds" on public.ad_requests for insert to authenticated
  with check (advertiser_id = auth.uid() and public.my_role() = 'advertiser');
create policy "requests: advertiser closes" on public.ad_requests for update to authenticated
  using (advertiser_id = auth.uid()) with check (advertiser_id = auth.uid());

create policy "chat: read" on public.messages for select to authenticated
  using (advertiser_id = auth.uid() or public.owns_listing(listing_id));
create policy "chat: send" on public.messages for insert to authenticated
  with check (sender = auth.uid() and (
    (advertiser_id = auth.uid() and public.my_role() = 'advertiser')
    or public.partner_may_write(listing_id, advertiser_id)));

revoke all on public.ad_requests, public.messages from anon, authenticated;
grant select, insert on public.ad_requests, public.messages to authenticated;
grant update (status) on public.ad_requests to authenticated;

revoke execute on function public.stamp_request(), public.stamp_message() from public, anon, authenticated;
revoke execute on function public.is_approved_partner(), public.partner_may_write(bigint, uuid) from public, anon;
grant execute on function public.is_approved_partner(), public.partner_may_write(bigint, uuid) to authenticated;
