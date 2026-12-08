# AuditPulse

Website performance, SEO and accessibility audits as a SaaS. Paste a URL and AuditPulse runs Google Lighthouse on mobile and desktop, scores the page, explains the top issues in plain language, and (on Pro) re-audits weekly and emails you when a score drops.

**Stack:** Next.js 14 (App Router) · Supabase (Postgres, Auth, row-level security) · Stripe subscriptions · Google PageSpeed Insights API · Resend · Vercel (background functions + cron)

## What's interesting in here

- **Billing that can't be spoofed.** The browser has read-only database access (RLS + revoked grants). Plan changes only happen through a signature-verified, idempotent Stripe webhook. See `lib/stripe/webhooks.ts` and `supabase/migrations/001_lock_down_client_writes.sql`.
- **Race-proof usage limits.** The free tier's 5 audits/month holds even when requests fire in parallel: each new audit checks its own rank among the month's countable rows (`lib/utils/usage.ts`).
- **Long-running audits on serverless.** Heavy sites take 1–2 minutes in Lighthouse, so audits run in the background with `waitUntil`, with retries and backoff for Google rate limits, and plain-English failure reasons (`lib/audits/run.ts`, `lib/pagespeed/client.ts`).
- **Honest scores.** A category Lighthouse couldn't measure is stored as `null` and shown as "—", never as a fake 0 that would trigger false score-drop alerts.
- **Weekly monitoring.** A Vercel Cron job re-audits every Pro user's site with bounded concurrency and a time budget (`app/api/cron/weekly-audit/route.ts`).
- **Hardened auth flows.** Open-redirect-safe `next` handling, email-confirmation callback, account deletion that cancels Stripe first.

## Running locally

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase, Stripe, Resend, PageSpeed keys
npm run dev
```

Run `supabase/schema.sql` in the Supabase SQL editor, then `supabase/migrations/001_lock_down_client_writes.sql`. For Stripe webhooks locally: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

## Docs

- [FUNCTIONALITY.md](FUNCTIONALITY.md): every feature, route, security rule and the full test record
- [TESTING.md](TESTING.md): how to test billing and webhooks
- [PLAN.md](PLAN.md): build plan and progress log
