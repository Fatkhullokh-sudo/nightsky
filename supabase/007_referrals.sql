-- Tracked referral links for media owners. Run after 006.
create table public.ref_links (
  id bigint generated always as identity primary key,
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  order_id bigint references public.orders (id) on delete cascade,
  label text not null check (length(label) between 1 and 80),
  target text not null check (length(target) <= 500 and target ~* '^https?://[^[:space:]/?#@]+([/?#][^[:space:]]*)?$')
);
alter table public.ref_links enable row level security;

create table public.ref_clicks (
  link_id bigint not null references public.ref_links (id) on delete cascade,
  day date not null default current_date,
  visitor text not null,
  hits int not null default 1,
  primary key (link_id, day, visitor)
);
alter table public.ref_clicks enable row level security;
revoke all on public.ref_clicks from anon, authenticated;

-- The owner of a link, and the advertiser of the order it belongs to, may see it.
create policy "links: read" on public.ref_links for select to authenticated using (
  owner_id = auth.uid()
  or exists (select 1 from public.orders o where o.id = order_id and o.advertiser_id = auth.uid()));
create policy "links: approved owner adds" on public.ref_links for insert to authenticated with check (
  owner_id = auth.uid() and public.is_approved_partner()
  and (order_id is null or exists (select 1 from public.orders o join public.listings l on l.id = o.listing_id
       where o.id = order_id and l.partner_id = auth.uid())));
create policy "links: owner deletes" on public.ref_links for delete to authenticated using (owner_id = auth.uid());
revoke all on public.ref_links from anon, authenticated;
grant select, delete on public.ref_links to authenticated;
grant insert (owner_id, order_id, label, target) on public.ref_links to authenticated;

-- Anyone who opens a link: count it and say where to go.
create function public.ref_open(c text, who text) returns text
language plpgsql security definer set search_path = public as $$
declare l ref_links;
begin
  select * into l from ref_links where code = c;
  if l.id is null then return null; end if;
  if who ~ '^[a-z0-9-]{8,40}$' then
    update ref_clicks set hits = least(hits + 1, 100) where link_id = l.id and day = current_date and visitor = who;
    if not found and (select count(*) from ref_clicks where link_id = l.id and day = current_date) < 10000 then
      insert into ref_clicks (link_id, visitor) values (l.id, who) on conflict do nothing;
    end if;
  end if;
  return l.target;
end $$;

create function public.ref_stats() returns table (link_id bigint, clicks bigint, people bigint)
language sql stable security definer set search_path = public as $$
  select l.id, coalesce(sum(k.hits), 0)::bigint, count(distinct k.visitor)
  from ref_links l left join ref_clicks k on k.link_id = l.id
  where l.owner_id = auth.uid()
     or exists (select 1 from orders o where o.id = l.order_id and o.advertiser_id = auth.uid())
  group by l.id
$$;

revoke execute on function public.ref_open(text, text), public.ref_stats() from public;
revoke execute on function public.ref_stats() from anon;
grant execute on function public.ref_open(text, text) to anon, authenticated;
grant execute on function public.ref_stats() to authenticated;
