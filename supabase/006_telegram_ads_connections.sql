-- Telegram Ads credentials are encrypted by the Edge Function before they reach this table.
-- No authenticated or anonymous client policy is defined: only the service role may access rows.
create table if not exists public.telegram_ads_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token_ciphertext text not null,
  token_iv text not null,
  account_id text not null,
  account_title text not null default '',
  currency text not null default '',
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.telegram_ads_connections enable row level security;
revoke all on public.telegram_ads_connections from anon, authenticated;
grant all on public.telegram_ads_connections to service_role;

comment on table public.telegram_ads_connections is
  'Encrypted Telegram Ads API credentials. Access only through the telegram-ads Edge Function using service_role.';
