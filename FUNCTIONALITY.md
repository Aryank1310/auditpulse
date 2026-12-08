# AuditPulse — Functionality

AuditPulse is a website audit SaaS. A user enters a URL and gets Google Lighthouse scores for **Performance, SEO, Accessibility and Best Practices**, plus Core Web Vitals and a prioritised list of issues to fix. Free users get 5 audits a month. Pro users ($19/month via Stripe) get unlimited audits, PDF reports, weekly re-audits and score-drop email alerts.

**Stack:** Next.js 14 (App Router) · Supabase (Postgres, Auth, RLS) · Stripe (Checkout, Billing Portal, webhooks) · Google PageSpeed Insights API · Resend (email) · @react-pdf/renderer · Tailwind · Vercel (hosting + cron)

---

## 1. Plans

| | Free | Pro — $19/month |
|---|---|---|
| Audits | 5 per calendar month (UTC) | Unlimited |
| Scores, Core Web Vitals, issue list | ✅ | ✅ |
| Audit history | Last 7 days | Last 365 days |
| PDF export | — | ✅ |
| Weekly scheduled re-audit | — | ✅ (Mondays 09:00 UTC) |
| Email alert when a score drops ≥10 points | — | ✅ |

**What counts as Pro.** Pro access is decided by one function, `hasProFeature()` in `lib/utils/tier.ts`: `tier = 'pro'` **and** `billing_period_end` is still in the future. Every gate (audit limit, PDF, cron, UI badges) uses it, so access ends at exactly the right moment without a downgrade job.

**How free usage is counted.** `lib/utils/usage.ts` counts the user's audits created since the 1st of the month (UTC), so usage resets automatically with no cron or counter column. The count includes:
- **Completed** audits.
- **Pending** audits started less than 6 minutes ago (still running).

It never includes:
- **Failed** audits. The user isn't charged for sites that couldn't be audited.
- **Stale pending** audits. If the serverless function was killed mid-run, the audit isn't counted.

---

## 2. Accounts and authentication

| Flow | Behaviour |
|---|---|
| **Sign up** (`/signup`) | Email + password (min 8 chars, confirmed twice). Email confirmation is on in Supabase, so the user sees *"Check your email"*. The link goes to `/auth/callback`, which signs them in and sends them on to their destination. Signing up with an address that's already registered shows the same message, so the form doesn't reveal which emails have accounts. |
| **Email confirmation** (`/auth/callback`) | Handles both PKCE `?code=` and `?token_hash=&type=` links. An invalid or expired link redirects to `/login?error=link_invalid`, which shows a fixed message. Only known error codes are displayed, so a crafted link can't put arbitrary text on the page. |
| **Sign in** (`/login`) | Email + password. An unconfirmed account gets a clear "confirm your email first" message. After sign-in the user goes to `redirectTo` if present (e.g. the page they were trying to open), otherwise `/dashboard`. |
| **Return-to-page** | Middleware sends signed-out visitors of `/dashboard/*` to `/login?redirectTo=<path+query>`. Signed-in visitors of `/login` or `/signup` are sent to `redirectTo`/`next` or `/dashboard`. |
| **Open-redirect protection** | `safeRedirectPath()` only accepts same-site paths. It rejects `//evil.com`, `/\evil.com`, control characters (e.g. `/%09/evil.com`) and anything over 512 chars. |
| **Sign out** | Sidebar button → server action → `/login`. |
| **Change password** (`/dashboard/settings`) | Min 8 chars (same rule as signup, shared constant). |
| **Delete account** (`/dashboard/settings`) | The user types `delete my account`. `POST /api/account/delete` (requires a JSON body, a CSRF guard) then: (1) **cancels every live Stripe subscription first**, so nobody keeps paying for a deleted account (if this fails, nothing is deleted); (2) deletes the auth user, which **cascades** to the profile, audits and subscription rows; (3) clears the session and redirects home. The Stripe customer record is kept for accounting. |

---

## 3. Audits

### Running an audit (`/dashboard/new` → `POST /api/audits/create`)
1. **URL validation** (`normalizeAuditUrl()` in `lib/utils/audit.ts`):
   - Bare domains get `https://`.
   - Only `http`/`https` are accepted.
   - URLs with credentials, `localhost`, `*.local`/`*.internal`, private and loopback IPs, IPv6 literals, and hosts without a dot are rejected.
   - Max length is 2048.
   - Fragments and trailing slashes are stripped, so `example.com/` and `example.com` are the same audit.
   - Every rejection returns a specific message and **doesn't use up quota**.
2. **Plan gate:** a free user at 5/5 gets a 403 with an "Upgrade to Pro" link.
3. A `pending` row is inserted.
4. **Race-proof limit:** after inserting, a free user's audit is kept only if it's among the first 5 countable audits of the month. If several requests are sent at once at 4/5, exactly one proceeds and the rest get 403 (verified).
5. **The audit runs in the background.** The route responds `202 { auditId }` in about 2 seconds and keeps running after the response, using `waitUntil` from `@vercel/functions` (`maxDuration` 300s). The browser goes straight to the report page, which updates itself until the audit finishes. This is what lets heavy sites (BBC, about 1 minute) complete instead of timing out.
6. **PageSpeed** (`lib/pagespeed/client.ts`, run by the shared runner in `lib/audits/run.ts`):
   - Runs **mobile and desktop in parallel**, with a 120-second timeout per request.
   - **Rate limits and Google errors** (`429`, `5xx`, network blips) are retried twice, after 2s and then 6s. Errors caused by the target site (Lighthouse `FAILED_DOCUMENT_REQUEST`, `NO_FCP`, `DNS_FAILURE`…) and timeouts fail immediately with a plain-English reason.
   - **Mobile is required; desktop is best-effort.** If only desktop fails, the audit still completes and a warning says desktop data is unavailable.
7. **On success:**
   - The row becomes `complete` with scores, issues and a **slim summary** (scores, metrics and warnings per device, about 0.6 KB). The full Lighthouse payload is not stored: it's 0.5–2 MB per audit and would fill the 500 MB free database within a few hundred audits.
   - For Pro users, the previous audit of the same URL is compared and a **score-drop email** is sent if any category fell by 10 or more.
8. **On failure:**
   - The row becomes `failed`, with the reason saved in `raw_response.error`.
   - The report page shows the reason (e.g. *"The page didn't show any content to Google's test browser. It may block automated visitors…"*) and confirms the attempt didn't count toward the limit.

### Scores that can't be measured
Some sites (e.g. nytimes.com) block or don't render for Google's test browser, so Lighthouse returns **no score** for a category rather than a low one.
- AuditPulse stores this as `null`, **never 0**.
- It shows **"—" / "Not measured"** on the report ring, dashboard pill, PDF and emails, plus a yellow notice explaining why.
- An unmeasured category is never compared for score-drop alerts, so there are no false "your score crashed" emails.
- If *every* category is unmeasured, or Lighthouse reports a runtime error, the audit fails with the reason.

### What is checked
- **Scores:** the four Lighthouse categories, using mobile scores (what Google ranks on).
- **Core Web Vitals and timings, mobile and desktop:** LCP, INP, CLS, FCP, TBT, Speed Index, TTI.
- **Issues** (anything that didn't pass, rated critical/high/medium/low by score):
  - **Performance:** render-blocking resources, unused CSS/JS, image optimisation/WebP/responsive images, cache TTL, text compression, animated content.
  - **SEO:** meta description, title, crawlability, robots.txt, canonical, hreflang, link text, font size, tap targets, structured data.
  - **Accessibility:** alt text, button/link names, labels, colour contrast, `lang`, landmarks, heading order, ARIA validity.
  - **Best practices:** HTTPS, HTTP/2, doctype/charset, vulnerable JS libraries, deprecations, console errors, image aspect ratio, and more.

### Viewing results
- **Dashboard (`/dashboard`):**
  - Audits within the plan's history window, newest first, with score pills and status.
  - A usage meter (e.g. `3 / 5`).
  - An upgrade nudge from 3 audits used.
- **Report (`/dashboard/audits/[id]`):**
  - Score rings, a metrics table (mobile vs desktop) and the issue list.
  - *Pending:* a spinner with a live "running for Ns" counter that **refreshes itself every 5 seconds**. The user can leave and come back.
  - *Failed:* the specific reason, plus a "try another URL" prompt.
  - *Stale pending (over 6 minutes, longer than the function can live):* shown as failed and not counted.
- **History window:**
  - Audits older than 7 days (free) or 365 days (Pro) disappear from the list.
  - Opening one directly shows "outside your history window" with an upgrade button.
  - Nothing is deleted, so upgrading brings old audits back.
- **Access control:**
  - Another user's audit ID returns a 404 page, and the PDF route returns 404 as well. Both queries are scoped by `user_id`.
  - Malformed IDs also return 404.

### PDF export (`GET /api/audits/[id]/pdf`, Pro only)
- Renders a branded PDF with `@react-pdf/renderer` and downloads it as `auditpulse-<domain>.pdf` (`Cache-Control: private, no-store`).
- Free user → 403.
- Not your audit → 404.
- Audit not complete → 409.

---

## 4. Billing (Stripe)

### Upgrade
- **Where:** `/pricing` or `/dashboard/billing` → `POST /api/billing/checkout` → Stripe Checkout.
- **Stripe customer:** created on the first upgrade and saved to the profile through the **service role**. It's race-safe: on a double-click, one request claims the slot and the other's customer is deleted.
- **Rejections:**
  - Already Pro → 400.
  - A `past_due` subscription exists → 409, with a pointer to update the card instead (prevents double billing).
- **From `/pricing`:**
  - Signed out → `/signup?next=/dashboard/billing`.
  - Already Pro, or any error → the billing page, which explains the current state.
- **Returning from Checkout:** Stripe redirects back before the webhook arrives, so `/dashboard/billing?success=true` shows *"Payment received — activating your Pro plan…"* and **polls every 2s for up to 30s** until the webhook has upgraded the profile. It then shows *"You're now on Pro!"* and refreshes the sidebar. If 30s pass, it says activation is still in progress instead of claiming success. `?canceled=true` shows "no charge was made".

### Manage / cancel
- `POST /api/billing/portal` opens the Stripe Billing Portal (update card, invoices, cancel).
- After canceling, Pro stays until the paid period ends. A banner shows "Pro access until <date>".

### Webhooks (`POST /api/webhooks/stripe`)
- Verifies the Stripe signature on the raw body.
- Is **idempotent** via the `stripe_events` table.
- Returns 500 on a processing error (without marking the event processed), so Stripe retries.
- Handled events:
  - `customer.subscription.created` / `updated` → **re-fetch the subscription from Stripe** (events arrive out of order) and upsert it. Only an `active` subscription grants Pro until the period end.
  - `customer.subscription.deleted` → mark it canceled; **never extend access** (caps `billing_period_end` at the earlier of the current value and the period end). It's a no-op if the account was already deleted.
  - `invoice.payment_failed` → on the first failed *renewal*, set access to **invoice date + 3 days grace** (not a free month) and email the user the hosted invoice link.
  - `charge.refunded` → a **full** refund downgrades immediately and cancels the subscription. A **partial** refund changes nothing.

### Billing edge cases (all verified with the Stripe CLI and test clocks)
| Scenario | Result |
|---|---|
| Same event delivered twice | Second is skipped (`stripe_events`) |
| created/updated events race | Final state is correct (re-fetched from Stripe) |
| Renewal payment fails | 3-day grace, email sent, billing page shows "Grace period ends …" and "Update payment method" |
| Payment recovered during grace | Back to a normal renewal date |
| Grace expires / subscription deleted | Access ends at the grace date and is never re-extended |
| User cancels | Pro until the period end, then Free |
| Full refund | Immediate downgrade, subscription canceled |
| Partial refund | No change |
| Resubscribe after expiry | Allowed; the existing Stripe customer is reused |
| Upgrade while past due | Blocked (409) to prevent double billing |
| Account deleted while subscribed | Subscription canceled first, then the data is removed |

---

## 5. Scheduled monitoring and email

- **Weekly re-audit:** Vercel Cron calls `GET /api/cron/weekly-audit` on Mondays at 09:00 UTC (`vercel.json`).
  - The route requires `Authorization: Bearer $CRON_SECRET`, and refuses everything if the secret is unset or under 16 chars.
  - For each Pro user it re-audits their most recently audited URL and emails an **audit-complete** summary. It sends a **score-drop alert** if any category fell by 10 or more.
  - Uses the same runner as on-demand audits.
  - **Runs 3 audits at a time.** Google throttles bursts: 6 simultaneous requests got a 429 in testing.
  - Processes the **least recently audited users first**.
  - Stops starting new audits after 160s, so none is killed mid-run. It returns `{ eligible, complete, failed, skipped }`.
  - A failed summary email doesn't prevent the score-drop alert, and an email failure never fails the audit.
- **Emails (Resend):** payment failed (with invoice link), audit complete, score drop.
  - The sender is `EMAIL_FROM`; the default `onboarding@resend.dev` only delivers to your own Resend account email.
  - Resend errors are thrown and logged, not silently ignored.
  - Links use `NEXT_PUBLIC_APP_URL`, falling back to Vercel's production URL, then `localhost`.

---

## 6. Security model

- **The database is read-only from the browser.**
  - RLS lets a signed-in user `SELECT` only their own profile, subscriptions and audits.
  - There are no insert/update/delete policies or grants for `anon`/`authenticated`.
  - All writes (tier, Stripe IDs, audits) happen in server routes using the service role.
  - This closes the hole where a user could `PATCH` their own profile to `tier='pro'` (see migration `001`).
- **Server-side checks:** every API route checks the session (401 when signed out). Pro features are checked on the server, not just hidden in the UI.
- **Webhook security:** Stripe signature verification, plus idempotency.
- **Cron:** shared-secret bearer token, refused when unset.
- **CSRF:** Supabase cookies are `SameSite=Lax`. Account deletion also requires `application/json`.
- **Security headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and a restrictive `Permissions-Policy`. `X-Powered-By` is removed.
- **Trigger safety:** the `SECURITY DEFINER` signup trigger has a pinned `search_path`.

---

## 7. Routes

**Pages**

| Path | Access | Purpose |
|---|---|---|
| `/` | public | Landing page |
| `/pricing` | public | Plans, comparison, FAQ, upgrade button |
| `/login`, `/signup` | signed-out | Auth forms (signed-in users are redirected) |
| `/auth/callback` | public | Email confirmation / magic-link landing |
| `/dashboard` | auth | Audit list, usage meter |
| `/dashboard/new` | auth | Run an audit |
| `/dashboard/audits/[id]` | auth, owner | Report |
| `/dashboard/billing` | auth | Plan, upgrade, portal, activation status |
| `/dashboard/settings` | auth | Email, change password, delete account |

**API**

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /api/audits/create` | user | Validate URL, enforce the limit, start the audit in the background → `202 { auditId }` |
| `GET /api/audits/[id]/pdf` | Pro, owner | PDF report |
| `POST /api/billing/checkout` | user | Create a Stripe Checkout session |
| `POST /api/billing/portal` | user with Stripe customer | Create a Billing Portal session |
| `POST /api/account/delete` | user + JSON confirm | Cancel subscriptions, delete account |
| `POST /api/webhooks/stripe` | Stripe signature | Billing state sync |
| `GET /api/cron/weekly-audit` | `CRON_SECRET` | Weekly Pro re-audits |

---

## 8. Data model (`supabase/schema.sql`)

- **profiles:**
  - `id` (= auth user), `stripe_customer_id`, `tier` (`free`|`pro`), `billing_period_end`, `created_at`.
  - Created automatically by a trigger on signup.
- **subscriptions:** `id` (Stripe sub ID), `user_id`, `status` (`active`|`past_due`|`canceled`|`incomplete`), `current_period_end`, `cancel_at_period_end`.
- **audits:**
  - `id`, `user_id`, `url`, `status` (`pending`|`complete`|`failed`), `scores`, `issues`, `raw_response`, `created_at`.
  - Indexed on `(user_id, created_at desc)`.
- **stripe_events:** processed webhook event IDs (idempotency).

Deleting an auth user cascades to all of the user's rows.

---

## 9. Environment variables

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret.** Server only |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Test or live keys |
| `STRIPE_WEBHOOK_SECRET` | From the Stripe webhook endpoint (production) or `stripe listen` (local) |
| `STRIPE_PRO_PRICE_ID` | The $19/month price |
| `GOOGLE_PSI_API_KEY` | PageSpeed Insights (free quota 25k requests/day) |
| `RESEND_API_KEY` | Email |
| `EMAIL_FROM` | Optional, e.g. `AuditPulse <alerts@yourdomain.com>` once the domain is verified in Resend |
| `CRON_SECRET` | Random, 32+ chars (`openssl rand -hex 32`). Vercel sends it automatically to cron routes |
| `NEXT_PUBLIC_APP_URL` | Production URL, e.g. `https://auditpulse.vercel.app` (used for Stripe redirects, auth emails, email links) |

---

## 10. Deploy checklist

Deployed 2026-12-08 to **https://auditpulse-sigma.vercel.app** (Vercel Hobby, project `auditpulse`). Code: https://github.com/Aryank1310/auditpulse. Stripe runs in **test mode** on purpose (portfolio demo; card 4242 4242 4242 4242).

1. ✅ `supabase/migrations/001_lock_down_client_writes.sql` — applied 2026-12-05. Run it on any new Supabase project too (or create the project from the updated `schema.sql`).
2. ✅ Supabase → Authentication → URL Configuration: **Site URL** `https://auditpulse-sigma.vercel.app`; **Redirect URLs** `https://auditpulse-sigma.vercel.app/**` and `http://localhost:3000/**`. Verified that both callbacks are accepted and other domains are not.
3. ✅ Stripe webhook `we_1UkQavRGiMp1SYSZ6MQu8qUP` → `https://auditpulse-sigma.vercel.app/api/webhooks/stripe`, test mode, API version `2025-02-24.acacia`, the five events above. Signing secret is in Vercel's `STRIPE_WEBHOOK_SECRET`. Verified with a resent event (accepted) and a forged one (rejected).
4. ✅ Stripe Billing Portal: default test-mode configuration is active.
5. ✅ All 12 env vars set in Vercel (production). `CRON_SECRET` is a separate value from local; `NEXT_PUBLIC_APP_URL` is the production URL.
6. ✅ Fluid compute on, default function timeout 300s, region iad1. Weekly cron registered (`0 9 * * 1`, Mondays 09:00 UTC).
7. ✅ Vercel is connected to the GitHub repo: every push to `main` deploys to production (verified 2026-12-08).
8. ⬜ (Optional) Verify a domain in Resend and set `EMAIL_FROM`. Without one, emails only reach your own Resend account address.

**Production smoke test, 2026-12-08** (throwaway account, deleted afterwards): magic-link sign-in → bbc.com audit completed in the background in ~50s (34/100/95/54) → Stripe test checkout → live webhook (`subscription.created` + `updated`) set the account to Pro → billing page shows Pro → PDF export 200 → billing portal session created → account deletion cancelled the Stripe subscription and removed the user, profile, audits and subscription rows.

---

## 11. Known limitations

- **One page per audit, not a site crawl.** `amazon.com` audits the homepage only, the same as PageSpeed Insights.
- **Some big sites can't be audited.** In testing, cnn.com and github.com took more than 90s in Google's own service, and sites that block automated browsers fail or show "Not measured". This is a limit of Lighthouse/PSI, not of AuditPulse. Typical small and medium sites finish in 10–30s.
- **Weekly cron capacity:** about 3 audits per 30–60s within one 300s run, roughly 15–30 Pro users per run. Beyond that, users are skipped (stalest first) and it should move to a queue, e.g. Vercel Queues or one cron invocation per batch.
- Background audits need **Fluid compute** (Vercel's default for new projects) for the 300s `maxDuration` on the Hobby plan. Without it the limit is 60s and heavy sites will time out (shown as failed, not charged).
- Report timestamps are formatted on the server (UTC on Vercel).
- "Priority support" on the pricing page is a promise, not a feature in the app.
- Cron-generated audits made while Pro still count toward the free limit if the user downgrades mid-month.

---

## 12. Test record — 2026-12-05

**Verified this pass (dev server + production build):**
- Every API route returns 401 when signed out; the webhook rejects bad signatures (400); the cron route rejects missing/wrong/`undefined` secrets.
- Signed-out `/dashboard/*` redirects keep the path and query; `/auth/callback` with a missing or invalid code or token goes to the `link_invalid` message; a spoofed `?error=` text isn't rendered.
- Open-redirect attempts (`//evil.com`, `/%09/evil.com`) fall back to `/dashboard`; a valid `redirectTo` is honoured.
- URL validation: 12 bad inputs rejected with specific messages and no quota used; invalid JSON, missing or non-string `url` → 400.
- Usage: stale pending and failed audits not counted; 3 concurrent requests at 4/5 → exactly one 201 and two 403s; the UI shows the limit message with an upgrade link.
- History: a 10-day-old audit is hidden from a free user's list and locked on direct open.
- Pro: audit, PDF download (valid `%PDF`), checkout blocked while Pro, portal session created.
- Cross-user: another user's audit → 404 on the report page and PDF, and empty through the raw REST API.
- Delete account (throwaway user, sandbox subscription): auth user, profile, audits and subscription rows gone; Stripe subscription canceled; the follow-up webhook returns 200.
- Checkout return: activation polling switches to Pro mid-poll and updates the sidebar; the 30s timeout message; the canceled message; the pricing page's Upgrade button signed in (→ Stripe Checkout, customer saved via the service role) and signed out (→ `/signup?next=/dashboard/billing`).
- Production build: type-check, lint, 18 routes, security headers present.

**Not exercised end to end:**
- Submitting the signup form to Supabase and clicking a real confirmation email. The callback route was verified with an admin-generated magic-link token.
- Real email delivery through Resend.
- Real email delivery to an actual Pro user (the cron run was tested with an `@example.com` user, which Resend's test sender refuses).
- *(Resolved)* Migration `001` was applied afterwards and re-verified. Every client write (update or insert on profiles, insert/update/delete on audits, insert on subscriptions, any access to stripe_events) now returns `42501 permission denied`, and logged-out reads are refused. Own-row reads, audit creation, report, billing page and portal still work.

**Big-site hardening pass (same day):**
- Large sites through the app:
  - **bbc.com:** about 42s in PSI and previously a guaranteed failure. It now completes in the background: Perf 44, SEO 100, A11y 93, BP 54.
  - **nytimes.com:** previously showed "Performance 0". It now stores `null`, renders "—" / "Not measured", and shows the reason for mobile and desktop.
  - **A nonexistent domain:** fails with a readable reason and isn't counted.
- The create route responds `202` in about 2s. The report page's live counter ticks and it switches to the result automatically.
- Retry and error mapping, checked offline with mocked `fetch`:
  - `429, 429, 200` → succeeds on the 3rd try.
  - `429` ×3 → "service is busy".
  - `503, 200` → retried.
  - Lighthouse `FAILED_DOCUMENT_REQUEST` and timeouts → no retry.
  - `NO_FCP` → readable message.
  - All-null scores → failed.
- `droppedCategories` ignores null on either side.
- Weekly cron with a throwaway Pro user: `{eligible:1, complete:1}` in 16s. The Resend rejection was logged, and the audit still completed.
- Stored `raw_response`: about 528 KB → **602 bytes** per audit.
- Production build passes.

