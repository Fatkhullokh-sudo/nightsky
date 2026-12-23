-- NightSky database for Supabase. Run once in the SQL Editor of a new project.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('advertiser', 'partner')),
  name text not null
);

create table public.listings (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.profiles (id),
  name text not null,
  channel text not null check (channel in ('Billboard', 'Telegram', 'Blogger', 'TV', 'Radio')),
  unit text not null,
  price numeric(12,2) not null check (price > 0)
);

create table public.orders (
  id bigint generated always as identity primary key,
  advertiser_id uuid not null default auth.uid() references public.profiles (id),
  listing_id bigint not null references public.listings (id),
  qty int not null check (qty > 0),
  cost numeric(14,2) not null default 0,
  text_uz text not null default '',
  text_ru text not null default '',
  link text not null default '' check (link = '' or link ~* '^https?://'),
  status text not null default 'draft',
  note text not null default '',
  views int not null default 0 check (views >= 0),
  leads int not null default 0 check (leads >= 0)
);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  actor uuid not null,
  status text not null,
  note text not null default '',
  at timestamptz not null default now()
);

-- New orders: always a draft, price calculated by the database.
create function public.new_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := 'draft';
  new.note := '';
  new.views := 0;
  new.leads := 0;
  select price * new.qty into new.cost from listings where id = new.listing_id;
  return new;
end $$;
create trigger new_order before insert on public.orders
  for each row execute function public.new_order();

-- Changes: who may move an order where, and who may edit what.
create function public.guard_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_advertiser boolean := old.advertiser_id = auth.uid();
  is_partner boolean := exists (select 1 from listings where id = old.listing_id and partner_id = auth.uid());
  ok boolean;
begin
  if (new.id, new.advertiser_id, new.listing_id, new.qty, new.cost)
     is distinct from (old.id, old.advertiser_id, old.listing_id, old.qty, old.cost) then
    raise exception 'These fields cannot change';
  end if;
  if (new.text_uz, new.text_ru, new.link) is distinct from (old.text_uz, old.text_ru, old.link)
     and not (is_advertiser and old.status in ('draft', 'changes_requested')) then
    raise exception 'The ad can only be edited by its advertiser before review';
  end if;
  if (new.views, new.leads) is distinct from (old.views, old.leads)
     and not (is_partner and old.status = 'live' and new.status = 'proof_sent') then
    raise exception 'Results are entered by the partner with the proof';
  end if;
  if new.status = old.status then
    if new.note is distinct from old.note then
      raise exception 'A comment needs a status change';
    end if;
    return new;
  end if;

  ok := (is_advertiser and (old.status, new.status) in (
          ('draft','in_review'), ('draft','cancelled'), ('in_review','cancelled'),
          ('changes_requested','in_review'), ('changes_requested','cancelled'),
          ('approved','paid'), ('approved','cancelled'), ('proof_sent','completed')))
     or (is_partner and (old.status, new.status) in (
          ('in_review','approved'), ('in_review','changes_requested'),
          ('paid','live'), ('live','proof_sent')));
  if not coalesce(ok, false) then
    raise exception 'Not allowed: % to %', old.status, new.status;
  end if;
  if new.status = 'in_review' and btrim(new.text_uz) = '' then
    raise exception 'An Uzbek text is required';
  end if;
  if new.note is not distinct from old.note then
    new.note := '';
  end if;
  if new.status in ('changes_requested', 'proof_sent') and btrim(new.note) = '' then
    raise exception 'Write a comment or proof link';
  end if;
  insert into order_events (order_id, actor, status, note) values (old.id, auth.uid(), new.status, new.note);
  return new;
end $$;
create trigger guard_order before update on public.orders
  for each row execute function public.guard_order();

-- Access rules (row level security).
alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;

create function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;

create function public.owns_listing(l bigint) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from listings where id = l and partner_id = auth.uid()) $$;

create policy "own profile: read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile: create" on public.profiles for insert to authenticated with check (id = auth.uid());

create policy "listings: read" on public.listings for select to authenticated using (true);
create policy "listings: partner adds" on public.listings for insert to authenticated
  with check (partner_id = auth.uid() and public.my_role() = 'partner');

create policy "orders: read" on public.orders for select to authenticated
  using (advertiser_id = auth.uid() or (status <> 'draft' and public.owns_listing(listing_id)));
create policy "orders: advertiser adds" on public.orders for insert to authenticated
  with check (advertiser_id = auth.uid() and public.my_role() = 'advertiser');
create policy "orders: both sides update" on public.orders for update to authenticated
  using (advertiser_id = auth.uid() or public.owns_listing(listing_id));

create policy "history: read" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

revoke all on public.profiles, public.listings, public.orders, public.order_events from anon, authenticated;
grant select, insert on public.profiles, public.listings to authenticated;
grant select, insert, update on public.orders to authenticated;
grant select on public.order_events to authenticated;
