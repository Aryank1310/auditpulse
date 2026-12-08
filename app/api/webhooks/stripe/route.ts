import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe/client";
import { createClient } from "@supabase/supabase-js";
import {
  handleSubscriptionCreated,
  handleSubscriptionUpdated,
  handleSubscriptionDeleted,
  handleInvoicePaymentFailed,
  handleChargeRefunded,
} from "@/lib/stripe/webhooks";

// IMPORTANT: must use request.text() — not request.json().
// Stripe signature verification requires the raw body bytes.
// re-serializing the JSON changes the byte layout and breaks the HMAC check.
export const runtime = "nodejs";

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function isAlreadyProcessed(eventId: string): Promise<boolean> {
  const supabase = getServiceClient();
  const { data } = await supabase
    .from("stripe_events")
    .select("event_id")
    .eq("event_id", eventId)
    .single();
  return !!data;
}

async function markProcessed(eventId: string): Promise<void> {
  const supabase = getServiceClient();
  await supabase.from("stripe_events").insert({
    event_id: eventId,
    processed_at: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const sig = request.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Stripe webhook signature verification failed:", message);
    return NextResponse.json({ error: `Webhook Error: ${message}` }, { status: 400 });
  }

  // Idempotency: skip events we've already handled
  const alreadyDone = await isAlreadyProcessed(event.id);
  if (alreadyDone) {
    return NextResponse.json({ received: true, skipped: true });
  }

  console.log(`[webhook] ${event.type} — ${event.id}`);

  try {
    switch (event.type) {
      case "customer.subscription.created":
        await handleSubscriptionCreated(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      case "charge.refunded":
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;

      default:
        // Unhandled event type — not an error, just not relevant
        break;
    }

    await markProcessed(event.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`Error processing Stripe event ${event.type}:`, message);
    // Return 500 so Stripe retries — but DON'T mark as processed
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
