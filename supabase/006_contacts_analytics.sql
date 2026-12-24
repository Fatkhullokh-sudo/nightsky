-- Contacts with visibility settings, imported ad statistics, AI advisor limit. Run after 005.

-- Phone and Telegram live in their own table: only the owner can read it directly.
create table public.contacts (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  phone text not null default '' check (phone = '' or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  telegram text not null default '' check (telegram = '' or telegram ~ '^[A-Za-z0-9_]{5,32}$'),
  show_phone boolean not null default true,
  show_telegram boolean not null default true,
  show_socials boolean not null default true
);
alter table public.contacts enable row level security;
create policy "contacts: own read" on public.contacts for select to authenticated using (user_id = auth.uid());
create policy "contacts: own add" on public.contacts for insert to authenticated with check (user_id = auth.uid());
create policy "contacts: own edit" on public.contacts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.contacts from anon, authenticated;
grant select, insert, update on public.contacts to authenticated;

-- What another person may see. Approved media owners are visible to signed-in users.
-- An advertiser is visible only to a media owner who has an order from them that was sent for review.
create function public.contact_of(other uuid) returns table (phone text, telegram text)
language sql stable security definer set search_path = public as $$
  select case when c.show_phone or c.user_id = auth.uid() then c.phone else '' end,
         case when c.show_telegram or c.user_id = auth.uid() then c.telegram else '' end
  from contacts c join profiles p on p.id = c.user_id
  where c.user_id = other and auth.uid() is not null and (
    c.user_id = auth.uid()
    or (p.role = 'partner' and p.approved)
    or exists (select 1 from orders o join listings l on l.id = o.listing_id
               where o.advertiser_id = other and l.partner_id = auth.uid() and o.status <> 'draft')
  )
$$;

create function public.hides_socials(who uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from contacts where user_id = who and not show_socials) $$;
create policy "channels: owner may hide" on public.social_channels as restrictive for select to authenticated
  using (partner_id = auth.uid() or not public.hides_socials(partner_id));

-- Statistics the person imports from their own ad and analytics accounts.
create table public.ad_stats (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  source text not null check (source in ('Google Ads', 'Meta Ads', 'Yandex Direct', 'Google Analytics', 'Yandex Metrica', 'Other')),
  day date not null,
  campaign text not null default '' check (length(campaign) <= 200),
  impressions bigint not null default 0 check (impressions >= 0),
  clicks bigint not null default 0 check (clicks >= 0),
  spend numeric(14,2) not null default 0 check (spend >= 0),
  conversions numeric(12,2) not null default 0 check (conversions >= 0),
  unique (user_id, source, day, campaign)
);
alter table public.ad_stats enable row level security;
create policy "stats: own" on public.ad_stats for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.ad_stats from anon, authenticated;
grant select, insert, update, delete on public.ad_stats to authenticated;

-- AI advisor: at most 20 questions per person per day. Only the function below writes here.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  used int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
create function public.use_ai() returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  insert into ai_usage (user_id, used) values (auth.uid(), 1)
  on conflict (user_id, day) do update set used = ai_usage.used + 1 where ai_usage.used < 20
  returning used into n;
  return n is not null;
end $$;

revoke execute on function public.contact_of(uuid), public.hides_socials(uuid), public.use_ai() from public, anon;
grant execute on function public.contact_of(uuid), public.hides_socials(uuid), public.use_ai() to authenticated;
