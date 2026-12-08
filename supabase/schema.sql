-- ============================================================
-- AuditPulse — Supabase schema
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor)
-- ============================================================

-- ── profiles ────────────────────────────────────────────────
create table if not exists public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id  text unique,
  tier                text not null default 'free' check (tier in ('free', 'pro')),
  billing_period_end  timestamptz,
  created_at          timestamptz not null default now()
);

-- Auto-create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── subscriptions ────────────────────────────────────────────
create table if not exists public.subscriptions (
  id                   text primary key,  -- Stripe subscription ID
  user_id              uuid not null references public.profiles(id) on delete cascade,
  status               text not null check (status in ('active', 'past_due', 'canceled', 'incomplete')),
  current_period_end   timestamptz not null,
  cancel_at_period_end boolean not null default false
);

-- ── audits ───────────────────────────────────────────────────
create table if not exists public.audits (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  url          text not null,
  status       text not null default 'pending' check (status in ('pending', 'complete', 'failed')),
  scores       jsonb,
  issues       jsonb,
  raw_response jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists audits_user_id_created_at on public.audits (user_id, created_at desc);

-- ── stripe_events (idempotency log) ──────────────────────────
create table if not exists public.stripe_events (
  event_id     text primary key,
  processed_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audits enable row level security;
alter table public.stripe_events enable row level security;

-- Browsers only READ their own rows. All writes (profile tier, Stripe IDs,
-- audits) happen in server routes with the service role, which bypasses RLS.
-- Never add update/insert policies here: a user could PATCH tier='pro'.

create policy "users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "users can read own subscription"
  on public.subscriptions for select
  using (auth.uid() = user_id);

create policy "users can read own audits"
  on public.audits for select
  using (auth.uid() = user_id);

-- stripe_events: service role only (no user-facing policies)
-- The webhook handler uses the service role key, which bypasses RLS

-- ============================================================
-- Grants — required so PostgREST can access tables
-- ============================================================

grant usage on schema public to anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.audits to authenticated;
grant select on public.subscriptions to authenticated;
-- stripe_events: only service_role (webhook uses service key)

grant all on public.profiles to service_role;
grant all on public.audits to service_role;
grant all on public.subscriptions to service_role;
grant all on public.stripe_events to service_role;
