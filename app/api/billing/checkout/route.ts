import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe/client";
import { hasProFeature } from "@/lib/utils/tier";
import { appUrl } from "@/lib/utils/url";
import { createClient as createServiceClient } from "@supabase/supabase-js";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id, tier, billing_period_end")
    .eq("id", user.id)
    .single();

  if (profile && hasProFeature(profile)) {
    return NextResponse.json({ error: "Already on Pro" }, { status: 400 });
  }

  // A past-due subscription is still being retried by Stripe; a new checkout
  // would double-bill. Send the user to the portal to fix their card instead.
  const { data: pastDue } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "past_due")
    .limit(1);

  if (pastDue?.length) {
    return NextResponse.json(
      { error: "Your last payment failed. Update your payment method in the billing portal." },
      { status: 409 }
    );
  }

  // Reuse existing Stripe customer or create a new one. Users can't write
  // their own profile (RLS), so the service client saves the customer ID.
  let customerId = profile?.stripe_customer_id;

  if (!customerId) {
    const service = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const customer = await stripe.customers.create({
      email: user.email,
      metadata: { supabase_user_id: user.id },
    });

    // Only claim the slot if it's still empty: a double-click can race here
    const { data: claimed, error } = await service
      .from("profiles")
      .update({ stripe_customer_id: customer.id })
      .eq("id", user.id)
      .is("stripe_customer_id", null)
      .select("stripe_customer_id")
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: "Could not set up billing" }, { status: 500 });
    }

    if (claimed) {
      customerId = customer.id;
    } else {
      // Another request won — use its customer and discard ours
      await stripe.customers.del(customer.id).catch(() => {});
      const { data: fresh } = await service
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();
      customerId = fresh?.stripe_customer_id ?? null;
    }
  }

  if (!customerId) {
    return NextResponse.json({ error: "Could not set up billing" }, { status: 500 });
  }

  const base = appUrl();

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: process.env.STRIPE_PRO_PRICE_ID!, quantity: 1 }],
    success_url: `${base}/dashboard/billing?success=true`,
    cancel_url: `${base}/dashboard/billing?canceled=true`,
    subscription_data: {
      metadata: { supabase_user_id: user.id },
    },
    allow_promotion_codes: true,
  });

  return NextResponse.json({ url: session.url });
}
