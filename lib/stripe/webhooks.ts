import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe/client";
import { sendPaymentFailedEmail } from "@/lib/email/send";

const GRACE_DAYS = 3;

// Use service-role client — webhook handler runs outside user auth context
function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// ── helpers ──────────────────────────────────────────────────────────────────

function toISO(epoch: number): string {
  return new Date(epoch * 1000).toISOString();
}

// Event payloads use the account's API version, not the SDK's pinned one.
// From 2025-03-31 onward, current_period_end lives on subscription items.
function periodEnd(subscription: Stripe.Subscription): string {
  const legacy = (subscription as { current_period_end?: number }).current_period_end;
  const item = subscription.items?.data?.[0] as { current_period_end?: number } | undefined;
  const epoch = legacy ?? item?.current_period_end;
  if (!epoch) throw new Error(`No current_period_end on subscription ${subscription.id}`);
  return toISO(epoch);
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacy = (invoice as { subscription?: string | { id: string } | null }).subscription;
  const modern = (invoice as {
    parent?: { subscription_details?: { subscription?: string | { id: string } } };
  }).parent?.subscription_details?.subscription;
  const sub = legacy ?? modern;
  if (!sub) return null;
  return typeof sub === "string" ? sub : sub.id;
}

// Supabase returns errors instead of throwing; throw so the route responds 500
// and Stripe retries rather than the event being marked processed.
function check(result: { error: unknown }, label: string) {
  if (result.error) {
    throw new Error(`${label}: ${JSON.stringify(result.error)}`);
  }
}

async function getUserIdFromCustomer(
  customerId: string
): Promise<string | null> {
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  if (error) throw new Error(`profile lookup: ${JSON.stringify(error)}`);
  if (!data) console.warn(`[webhook] no profile for Stripe customer ${customerId}`);
  return data?.id ?? null;
}

type DbStatus = "active" | "past_due" | "canceled" | "incomplete";

function toDbStatus(status: Stripe.Subscription.Status): DbStatus {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return "incomplete";
  }
}

// created/updated events arrive concurrently and out of order, so the payload
// may be stale. Re-fetch the subscription and write its current state.
// Only an active subscription grants Pro time; grace periods and cancellations
// are handled by the invoice/deleted handlers.
async function syncSubscription(subscriptionId: string) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const supabase = getServiceClient();
  const userId = await getUserIdFromCustomer(subscription.customer as string);
  if (!userId) return;

  const status = toDbStatus(subscription.status);
  const end = periodEnd(subscription);

  // Portal cancellations may set cancel_at instead of cancel_at_period_end
  const canceling = subscription.cancel_at_period_end || subscription.cancel_at != null;

  check(
    await supabase.from("subscriptions").upsert({
      id: subscription.id,
      user_id: userId,
      status,
      current_period_end: end,
      cancel_at_period_end: canceling,
    }),
    "subscriptions.upsert"
  );

  if (status === "active") {
    check(
      await supabase
        .from("profiles")
        .update({ tier: "pro", billing_period_end: end })
        .eq("id", userId),
      "profiles.update"
    );
  }
}

// ── event handlers ────────────────────────────────────────────────────────────

export async function handleSubscriptionCreated(subscription: Stripe.Subscription) {
  await syncSubscription(subscription.id);
}

export async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  await syncSubscription(subscription.id);
}

export async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
) {
  const supabase = getServiceClient();
  const userId = await getUserIdFromCustomer(subscription.customer as string);
  if (!userId) return;

  const end = periodEnd(subscription);

  // Do NOT immediately downgrade: keep Pro until the paid period ends.
  // But never extend access — a refunded or unpaid (grace-expired) user
  // already has an earlier billing_period_end, which must stand.
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("billing_period_end")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`profile read: ${JSON.stringify(error)}`);
  // Account deletion cancels the subscription and then removes the profile,
  // so this event can arrive after the user is gone. Nothing left to update.
  if (!profile) return;

  const current = profile.billing_period_end;
  const capped = current && new Date(current) < new Date(end) ? current : current ? end : null;

  check(
    await supabase.from("profiles").update({ billing_period_end: capped }).eq("id", userId),
    "profiles.update"
  );
  check(
    await supabase.from("subscriptions").update({
      status: "canceled",
      current_period_end: end,
      cancel_at_period_end: true,
    }).eq("id", subscription.id),
    "subscriptions.update"
  );
}

export async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  const supabase = getServiceClient();
  const userId = await getUserIdFromCustomer(invoice.customer as string);
  if (!userId) return;

  const subscriptionId = invoiceSubscriptionId(invoice);
  if (subscriptionId) {
    await syncSubscription(subscriptionId);

    // A failed renewal starts a 3-day grace window. Stripe has already moved
    // the period forward, so cap access at grace end instead of a full month.
    // Only on the first attempt, and only if still past_due (a retry may
    // already have succeeded by the time this event is delivered).
    if (invoice.billing_reason === "subscription_cycle" && invoice.attempt_count === 1) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      if (subscription.status === "past_due") {
        const graceEnd = toISO(invoice.created + GRACE_DAYS * 24 * 60 * 60);
        check(
          await supabase
            .from("profiles")
            .update({ billing_period_end: graceEnd })
            .eq("id", userId),
          "profiles.update"
        );
      }
    }
  }

  const { data: userData } = await supabase.auth.admin.getUserById(userId);
  const email = userData?.user?.email;
  if (email) {
    await sendPaymentFailedEmail(email, invoice.hosted_invoice_url ?? null).catch(
      (err) => console.error("Failed to send payment-failed email:", err)
    );
  }
}

export async function handleChargeRefunded(charge: Stripe.Charge) {
  const supabase = getServiceClient();
  const customerId = charge.customer as string;
  const userId = await getUserIdFromCustomer(customerId);
  if (!userId) return;

  const isFullRefund = charge.amount_refunded === charge.amount;

  if (!isFullRefund) {
    // Partial refund: keep access, the subscription continues as normal
    console.log(`[webhook] partial refund ${charge.amount_refunded}/${charge.amount} for user ${userId}`);
    return;
  }

  // Full refund → downgrade immediately and stop future billing.
  check(
    await supabase.from("profiles").update({
      tier: "free",
      billing_period_end: null,
    }).eq("id", userId),
    "profiles.update"
  );

  const subscriptions = await stripe.subscriptions.list({ customer: customerId, status: "all" });
  for (const sub of subscriptions.data) {
    if (["active", "trialing", "past_due", "unpaid"].includes(sub.status)) {
      await stripe.subscriptions.cancel(sub.id);
    }
  }
}
