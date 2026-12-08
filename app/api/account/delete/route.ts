import { NextRequest, NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe/client";

const CONFIRM_PHRASE = "delete my account";

// Permanently deletes the signed-in user. Order matters: stop billing first
// so a failure later can't leave someone paying for a deleted account.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Cross-site forms can't send application/json without a CORS preflight,
  // which adds a CSRF guard on top of the SameSite=Lax session cookie.
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
  }

  const body = await request.json().catch(() => ({}));
  if (body?.confirm !== CONFIRM_PHRASE) {
    return NextResponse.json({ error: "Confirmation phrase missing" }, { status: 400 });
  }

  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: profile } = await service
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.stripe_customer_id) {
    try {
      const subs = await stripe.subscriptions.list({
        customer: profile.stripe_customer_id,
        status: "all",
      });
      for (const sub of subs.data) {
        if (!["canceled", "incomplete_expired"].includes(sub.status)) {
          await stripe.subscriptions.cancel(sub.id);
        }
      }
    } catch (err) {
      console.error("[account.delete] could not cancel subscriptions:", err);
      return NextResponse.json(
        { error: "Couldn't cancel your subscription. Nothing was deleted — please try again." },
        { status: 502 }
      );
    }
  }

  // Deleting the auth user cascades to profiles → audits and subscriptions.
  const { error } = await service.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account.delete] deleteUser failed:", error);
    return NextResponse.json({ error: "Couldn't delete your account. Please try again." }, { status: 500 });
  }

  // Clear the session cookies; the user no longer exists server-side.
  await supabase.auth.signOut().catch(() => {});

  return NextResponse.json({ deleted: true });
}
