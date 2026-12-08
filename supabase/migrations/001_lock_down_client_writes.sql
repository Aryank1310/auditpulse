-- ============================================================
-- 001 — Lock down client-side writes
--
-- Problem: the original schema let any signed-in user UPDATE their own
-- profile row through the public API (anon key + their JWT), e.g.
--   PATCH /rest/v1/profiles?id=eq.<me>  {"tier":"pro","billing_period_end":"2099-01-01"}
-- which granted Pro for free. Users could also insert/update audits
-- directly, bypassing the free-tier limit and faking scores.
--
-- Every write in the app goes through server routes using the service
-- role (which bypasses RLS), so browsers only ever need to READ.
--
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- ============================================================

-- Remove write policies
drop policy if exists "users can update own profile" on public.profiles;
drop policy if exists "users can insert own audits"  on public.audits;
drop policy if exists "users can update own audits"  on public.audits;

-- Remove write privileges (defence in depth: no policy AND no grant)
revoke insert, update, delete on public.profiles      from anon, authenticated;
revoke insert, update, delete on public.audits        from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke all                    on public.stripe_events from anon, authenticated;

-- Logged-out visitors never read these tables
revoke select on public.profiles, public.audits, public.subscriptions from anon;

-- Signed-in users can still read their own rows (RLS select policies remain)
grant select on public.profiles, public.audits, public.subscriptions to authenticated;

-- Optional cleanup: leftover column from the old counter-based usage tracking
-- (usage is now counted from the audits table). Unused by the app; uncomment
-- to drop it.
-- alter table public.profiles drop column if exists audits_this_month;

-- Pin search_path on the SECURITY DEFINER trigger so it can't be hijacked
-- by objects in another schema (Supabase security advisor warning)
alter function public.handle_new_user() set search_path = public;
