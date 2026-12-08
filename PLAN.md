# AuditPulse — Website Audit SaaS
> Full-stack SaaS with auth, subscription billing (Stripe), and website performance auditing.
> Built to impress recruiters: real billing edge cases, idempotent webhooks, feature gating.
> Total cost to build: $0 (all free tiers).

---

## Tech Stack

| Layer | Tool | Why free |
|---|---|---|
| Framework | Next.js 14 (App Router) | Open source |
| Auth + DB | Supabase | Free tier: 500MB DB, 50k MAU |
| Payments | Stripe | Test mode is 100% free |
| Audit API | Google PageSpeed Insights | 25,000 req/day, free |
| Email | Resend | 3,000 emails/month free |
| PDF export | @react-pdf/renderer | Open source |
| Hosting | Vercel | Free tier |
| Styling | Tailwind CSS + shadcn/ui | Open source |

---

## Subscription Tiers

### Free
- 5 audits per month
- All 20+ audit checks
- 7-day audit history
- No PDF export
- No scheduled monitoring
- No email alerts

### Pro — $19/month (Stripe test mode)
- Unlimited audits
- All 20+ audit checks
- 1-year audit history
- PDF export
- Weekly scheduled re-audit
- Email alerts on score drop

---

## Pages & Routes

| Route | Description |
|---|---|
| `/` | Landing page — hero, features, pricing CTA |
| `/pricing` | Free vs Pro comparison, Stripe checkout |
| `/login` | Supabase auth form |
| `/signup` | Supabase auth form |
| `/dashboard` | Audit history, usage meter (X of 5 this month) |
| `/dashboard/new` | URL input → starts audit → redirect to report |
| `/dashboard/audits/[id]` | Full report: scores, issues, recommendations |
| `/dashboard/settings` | Profile, notifications, delete account |
| `/dashboard/billing` | Current plan, upgrade/cancel, Stripe portal |
| `/api/audits/create` | POST — validates tier, calls PageSpeed, saves to DB |
| `/api/webhooks/stripe` | POST — all Stripe events, idempotent |
| `/api/billing/checkout` | POST — creates Stripe Checkout session |
| `/api/billing/portal` | POST — creates Stripe Customer Portal session |

---

## Database Schema (Supabase / Postgres)

### `profiles` (extends auth.users)
```sql
id               uuid PK FK → auth.users.id
stripe_customer_id text          -- set on first checkout
tier             text           -- 'free' | 'pro'
billing_period_end timestamptz  -- pro features valid until this date
created_at       timestamptz
```
Monthly usage is counted from `audits` rows created since the 1st (UTC), so it resets without a counter column or cron (`lib/utils/usage.ts`).

### `subscriptions`
```sql
id                   text PK     -- Stripe subscription ID
user_id              uuid FK → profiles.id
status               text        -- active | past_due | canceled | incomplete
current_period_end   timestamptz
cancel_at_period_end bool
```

### `audits`
```sql
id           uuid PK
user_id      uuid FK → profiles.id  -- RLS: users see only their own
url          text                   -- normalized (strip trailing slash)
status       text                   -- pending | complete | failed
scores       jsonb                  -- {performance, seo, accessibility, best_practices}
issues       jsonb                  -- [{category, title, description, impact}]
raw_response jsonb                  -- full PageSpeed response
created_at   timestamptz
```

### `stripe_events` (idempotency log)
```sql
event_id     text PK   -- Stripe event ID
processed_at timestamptz
```

### RLS Policies
- `profiles`: users can only read/update their own row
- `audits`: users can only read/insert their own rows
- `subscriptions`: users can only read their own row
- `stripe_events`: service role only (webhook handler)

---

## What the Audit Checks

### From Google PageSpeed Insights API (automatic)
- Performance score (0–100)
- SEO score (0–100)
- Accessibility score (0–100)
- Best Practices score (0–100)
- Core Web Vitals: LCP, INP, CLS
- First Contentful Paint (FCP)
- Total Blocking Time (TBT)
- Mobile vs desktop scores (run both)

### From HTML parsing (fetch URL ourselves)
- Meta title presence + length (50–60 chars ideal)
- Meta description presence + length (120–160 chars ideal)
- Open Graph tags (og:title, og:description, og:image)
- Twitter Card tags
- H1 tag count (should be exactly 1)
- Heading structure (H1 → H2 → H3 hierarchy)
- Images missing alt text
- HTTPS / SSL active
- robots.txt accessible
- sitemap.xml accessible
- Viewport meta tag present
- Canonical URL tag

---

## Billing Edge Cases (the "senior" part)

| Event | What we do |
|---|---|
| `invoice.payment_failed` | Mark `past_due`, send email, 3-day grace (from renewal invoice date — Stripe's new period end is ignored). After grace: free limits apply; checkout blocked until card fixed in portal |
| `customer.subscription.deleted` | Do NOT immediately downgrade. Keep Pro until `billing_period_end`, but never extend it (refunded / grace-expired users stay cut off) |
| Cancel mid-cycle | Set `cancel_at_period_end: true` (also honours `cancel_at`). Show "Pro until [date]" in UI while access lasts |
| Duplicate webhook | Check `stripe_events` table for event ID. Skip if already processed |
| Resubscription | Checkout allowed once Pro has lapsed; reuses existing stripe_customer_id; `subscription.created` restores Pro |
| `charge.refunded` | Full refund → downgrade immediately and cancel the subscription. Partial → keep access, log event |

All six verified 2026-12-05 with a Stripe test clock (renewal, failed renewal, recovery) and a hand-signed duplicate event. Subscription events re-fetch the subscription from Stripe, so out-of-order delivery is safe.

---

## Folder Structure

```
app/
  (marketing)/
    page.tsx                  ← landing
    pricing/page.tsx
  (auth)/
    login/page.tsx
    signup/page.tsx
  (dashboard)/
    layout.tsx                ← sidebar nav, auth guard
    dashboard/page.tsx
    audits/[id]/page.tsx
    settings/page.tsx
    billing/page.tsx
  api/
    audits/create/route.ts
    billing/checkout/route.ts
    billing/portal/route.ts
    webhooks/stripe/route.ts   ← raw body, no body parser middleware

lib/
  supabase/
    client.ts                 ← browser Supabase client
    server.ts                 ← server Supabase client (cookies)
  stripe/
    client.ts
    webhooks.ts               ← per-event handlers
  pagespeed/
    client.ts                 ← Google API wrapper
    parser.ts                 ← extract issues from raw response
  email/
    templates.ts              ← Resend email templates
  utils/
    tier.ts                   ← canRunAudit(), hasProFeature() helpers

middleware.ts                 ← protect /dashboard/* routes

components/
  audit/
    ScoreRing.tsx
    IssueList.tsx
    AuditCard.tsx
    PdfTemplate.tsx
  billing/
    PricingCard.tsx
    UsageMeter.tsx
    BillingBanner.tsx         ← shown when past_due
  ui/                         ← shadcn/ui components live here
```

---

## External Accounts / Plugins Needed

Before building, set these up (all free):

| Service | What for | Sign-up URL |
|---|---|---|
| Supabase | Database + Auth | supabase.com |
| Stripe | Payments (use test mode) | stripe.com |
| Resend | Transactional email | resend.com |
| Vercel | Hosting + Cron jobs | vercel.com |
| Google PSI API | No key needed initially (25k/day free without key) | — |

### Environment Variables Needed
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # for webhook handler

# Stripe
STRIPE_SECRET_KEY=                # sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=  # pk_test_...
STRIPE_WEBHOOK_SECRET=            # whsec_...
STRIPE_PRO_PRICE_ID=              # price_...

# Resend
RESEND_API_KEY=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Build Order & Task List

Tasks are ordered by dependency — complete in this sequence.

### Phase 1 — Scaffold ✅
- [x] `1.1` Create Next.js 14 app — scaffolded manually (all files written)
- [x] `1.2` Install + configure Tailwind CSS — `tailwind.config.ts` + `globals.css`
- [x] `1.3` Install + configure shadcn/ui — Button, Input, Label, Card, Badge, Separator
- [x] `1.4` Create `.env.local` from template — `.env.local` + `.env.local.example`
- [x] `1.5` Create basic folder structure — all route groups and lib folders created

### Phase 2 — Supabase
- [ ] `2.1` Create Supabase project (manual — go to supabase.com)
- [ ] `2.2` Run `supabase/schema.sql` in Supabase SQL editor (creates all 4 tables + RLS)
- [x] `2.3` TypeScript types — `lib/supabase/types.ts`
- [x] `2.4` Create `lib/supabase/client.ts` and `lib/supabase/server.ts`
- [x] `2.5` Auth trigger in schema.sql (auto-creates profile row on signup)
- [ ] `2.6` Fill in `NEXT_PUBLIC_SUPABASE_URL` and keys in `.env.local`

### Phase 3 — Auth ✅
- [x] `3.1` Build `/signup` page + server action
- [x] `3.2` Build `/login` page + server action
- [x] `3.3` Build `middleware.ts` to protect `/dashboard/*`
- [x] `3.4` Logout button in dashboard layout (sidebar)
- [x] `3.5` Dashboard layout with sidebar nav, usage meter, user display
- [x] `3.6` Landing page + placeholder pages for all dashboard routes

### Phase 4 — Stripe Billing ✅
- [x] `4.1-prep` `lib/stripe/client.ts` + `lib/utils/tier.ts` written
- [ ] `4.1` Create Stripe account, add Pro product + price in test mode (manual)
- [x] `4.2` Create `lib/stripe/client.ts`
- [x] `4.3` Build `/api/billing/checkout/route.ts`
- [x] `4.4` Build `/api/billing/portal/route.ts`
- [x] `4.5` Build `/api/webhooks/stripe/route.ts` with idempotency
- [x] `4.6` Implement all 6 billing edge cases in webhook handler
- [x] `4.7` Build `/dashboard/billing` page (plan info + Stripe portal link)
- [x] `4.8` Build `BillingBanner` component (shown on `past_due`)

### Phase 5 — Audit Engine ✅
- [x] `5.1` Build `lib/pagespeed/client.ts` (call Google API)
- [x] `5.2` Build `lib/pagespeed/parser.ts` (extract scores + issues)
- [x] `5.3` Build `lib/utils/tier.ts` (`canRunAudit`, `hasProFeature`)
- [x] `5.4` Build `/api/audits/create/route.ts` (tier check + API call + DB save)
- [x] `5.5` Build `/dashboard/new` page (URL form + loading state)

### Phase 6 — Dashboard & Report ✅
- [x] `6.1` Build `ScoreRing` component (circular score visualisation)
- [x] `6.2` Build `IssueList` component (grouped by category)
- [x] `6.3` Build `AuditCard` component (for dashboard list)
- [x] `6.4` Build `/dashboard/audits/[id]` report page
- [x] `6.5` Build `/dashboard` page (history list + usage meter)
- [x] `6.6` Build `UsageMeter` component (X of 5 audits used)

### Phase 7 — Marketing Pages ✅
- [x] `7.1` Build landing page `/` (hero + features + testimonials)
- [x] `7.2` Build `/pricing` page (Free vs Pro cards + Stripe checkout)

### Phase 8 — Pro Features ✅
- [x] `8.1` Build PDF export with `@react-pdf/renderer`
- [x] `8.2` Build Vercel Cron job for scheduled weekly re-audits
- [x] `8.3` Build Resend email templates (payment failure, audit complete)
- [x] `8.4` Build score drop detection + alert email logic

### Phase 9 — Polish
- [x] `9.1` Build `/dashboard/settings` page
- [x] `9.2` Add loading skeletons everywhere
- [x] `9.3` Add error boundaries + 404 page
- [x] `9.4` Test all 6 Stripe webhook edge cases with Stripe CLI
- [x] Pre-deploy test sweep + fixes (2026-12-05) — see FUNCTIONALITY.md §10 checklist and §12 test record. RLS migration 001 applied and verified.
- [ ] `9.5` Deploy to Vercel + set environment variables
- [ ] `9.6` Test full flow end-to-end (signup → audit → upgrade → cancel → renew)

---

## Notes for Future Sessions

- **Build Phase 4 (Stripe) before Phase 5 (Audits)** — the audit creation route needs to know the user's tier before calling the API.
- **Webhook handler needs raw body** — in Next.js App Router, use `request.text()` not `request.json()` for the Stripe webhook route. Otherwise signature verification fails.
- **Supabase service role key** — only use this in the webhook handler (server-side, never exposed to client). The anon key is used everywhere else.
- **Google PageSpeed API** — no API key needed for development (25k/day). Add a key via Google Cloud Console for production.
- **Stripe CLI** — use `stripe listen --forward-to localhost:3000/api/webhooks/stripe` to test webhooks locally.
