-- Bring your own AI. Run after 007. NOT applied to the live project until reviewed.
-- Browsers get no access to these tables at all: only the ai-gateway function (service role) does.
create table public.ai_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('openai', 'anthropic', 'gemini', 'groq', 'deepseek', 'openrouter')),
  label text not null check (length(label) between 1 and 60),
  model text not null check (length(model) between 1 and 120),
  key_hint text not null check (length(key_hint) <= 4),
  key_cipher text not null,
  key_iv text not null,
  is_default boolean not null default false,
  daily_limit int not null default 50 check (daily_limit between 1 and 500),
  status text not null default 'untested' check (status in ('untested', 'ok', 'failed')),
  tested_at timestamptz,
  created_at timestamptz not null default now()
);
create index ai_connections_user on public.ai_connections (user_id);
create unique index ai_connections_one_default on public.ai_connections (user_id) where is_default;
alter table public.ai_connections enable row level security;
revoke all on public.ai_connections from anon, authenticated;

create table public.ai_connection_usage (
  connection_id uuid not null references public.ai_connections (id) on delete cascade,
  day date not null default current_date,
  requests int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  primary key (connection_id, day)
);
alter table public.ai_connection_usage enable row level security;
revoke all on public.ai_connection_usage from anon, authenticated;

-- Counts one request if today's limit allows it. One statement, so parallel calls cannot pass the limit.
create function public.ai_take(connection uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into ai_connection_usage (connection_id, requests) values (connection, 1)
  on conflict (connection_id, day) do update set requests = ai_connection_usage.requests + 1
    where ai_connection_usage.requests < (select daily_limit from ai_connections where id = connection)
  returning requests into n;
  return n is not null;
end $$;

create function public.ai_tokens(connection uuid, input bigint, output bigint) returns void
language sql security definer set search_path = public as $$
  update ai_connection_usage set input_tokens = input_tokens + greatest(input, 0), output_tokens = output_tokens + greatest(output, 0)
  where connection_id = connection and day = current_date
$$;

-- Making one connection the default clears the old one in the same transaction.
create function public.ai_set_default(owner uuid, connection uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ai_connections where id = connection and user_id = owner) then return; end if;
  update ai_connections set is_default = false where user_id = owner and is_default;
  update ai_connections set is_default = true where id = connection;
end $$;

revoke execute on function public.ai_take(uuid), public.ai_tokens(uuid, bigint, bigint), public.ai_set_default(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ai_take(uuid), public.ai_tokens(uuid, bigint, bigint), public.ai_set_default(uuid, uuid) to service_role;
