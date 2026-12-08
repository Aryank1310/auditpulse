# AuditPulse — Local Testing Guide

## Prerequisites
- Dev server running: `npm run dev`
- Stripe CLI forwarding (snapshot events only — `--all-thin` sends `v1.`-prefixed thin events the handler ignores):
  `stripe listen --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.payment_failed,charge.refunded --forward-to localhost:3000/api/webhooks/stripe`

---

## Step 1 — Get a real subscription (required for webhook tests)

1. Go to `http://localhost:3000/signup` → create an account
2. Go to `/pricing` → click **Upgrade to Pro**
3. Use Stripe test card: `4242 4242 4242 4242` / any future date / any CVC
4. After checkout, check `/dashboard/billing` — you should see **Pro plan**

After subscribing, grab your Stripe Customer ID from the Stripe dashboard:
`https://dashboard.stripe.com/test/customers` → click your customer → copy the `cus_...` ID

---

## Step 2 — Test each webhook edge case

After subscribing, your terminal running `stripe listen` will show event IDs like `evt_...`.
Run these in a **separate** terminal tab.

### Case 1 — Duplicate webhook (idempotency)
Send the same event twice. The second should be skipped.
```bash
# Replace evt_XXX with a real event ID from your stripe listen output
stripe events resend evt_XXX
stripe events resend evt_XXX
```
**Expected:** First returns 200 `{processed: true}`, second returns 200 `{skipped: true}`.
**Check:** `stripe_events` table in Supabase — only one row for that event ID.

---

### Case 2 — Payment failure (past_due)
```bash
stripe trigger invoice.payment_failed
```
**Expected:**
- `subscriptions.status` → `past_due`
- Billing page shows red banner: "Your payment failed"
- Email sent to user (check Resend dashboard or console logs)

---

### Case 3 — Cancel mid-cycle (keep access until period end)
In the Stripe dashboard, cancel the subscription:
`https://dashboard.stripe.com/test/subscriptions` → Cancel subscription → "Cancel at period end"

Or via the billing portal from `/dashboard/billing` → Manage subscription → Cancel.

**Expected:**
- `subscriptions.cancel_at_period_end` → `true`
- Billing page shows amber banner: "Pro until [date]"
- User still has Pro access until `billing_period_end`

---

### Case 4 — Subscription deleted (no immediate downgrade)
```bash
stripe trigger customer.subscription.deleted
```
**Expected:**
- `subscriptions.status` → `canceled`
- `profiles.tier` stays `pro` (not immediately downgraded)
- `profiles.billing_period_end` set to period end date
- User retains Pro features until that date

---

### Case 5 — Resubscription (after cancellation)
After the subscription is canceled, go to `/pricing` and subscribe again.

**Expected:**
- New subscription created → `customer.subscription.created` fires
- `profiles.tier` → `pro` again
- `profiles.billing_period_end` updated to new period

---

### Case 6 — Charge refunded

**Full refund → immediate downgrade:**
```bash
stripe trigger charge.refunded
```
Or in Stripe dashboard: Payments → find the charge → Refund → Full amount.

**Expected:**
- `profiles.tier` → `free`
- `profiles.billing_period_end` → null
- User loses Pro immediately

**Partial refund → keep access:**
In Stripe dashboard: Payments → Refund → partial amount (e.g. $5).
**Expected:** No change to tier or billing_period_end.

---

## Step 3 — Test the full audit flow

1. Go to `/dashboard/new`
2. Enter `https://example.com`
3. Wait ~10–15 seconds for PageSpeed results
4. Check the report at `/dashboard/audits/[id]`

**Free tier limit test:** Run 5 audits → 6th should return 403.

**Pro PDF export test:**
1. Subscribe to Pro
2. Run an audit
3. On the report page, click **Export PDF**
4. Should download a PDF with scores and issues

---

## Step 4 — Test auth edge cases

- Sign out → try to access `/dashboard` → should redirect to `/login`
- Try `/dashboard/audits/[some-other-users-id]` → should return 404 (RLS blocks it)

---

## Stripe test cards

| Scenario | Card number |
|---|---|
| Success | 4242 4242 4242 4242 |
| Decline | 4000 0000 0000 0002 |
| Requires 3DS | 4000 0025 0000 3155 |
| Insufficient funds | 4000 0000 0000 9995 |
