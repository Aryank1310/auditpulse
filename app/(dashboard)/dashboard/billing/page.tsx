"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { hasProFeature } from "@/lib/utils/tier";

type Profile = {
  tier: string;
  billing_period_end: string | null;
  stripe_customer_id: string | null;
};

type Subscription = {
  status: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

type Loaded = { profile: Profile | null; subscription: Subscription | null };

async function loadBilling(): Promise<Loaded> {
  const supabase = createClient();
  // The local session is enough here: the user id only narrows the query,
  // and RLS on the server still limits rows to the signed-in user. This skips
  // a ~1 s round trip to the auth server before the page can show anything.
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { profile: null, subscription: null };

  // Both rows are fetched together; the subscription is still only used when
  // the profile has a Stripe customer, exactly as before.
  const [{ data: profile }, { data: latestSubscription }] = await Promise.all([
    supabase
      .from("profiles")
      .select("tier, billing_period_end, stripe_customer_id")
      .eq("id", user.id)
      .single(),
    supabase
      .from("subscriptions")
      .select("status, current_period_end, cancel_at_period_end")
      .eq("user_id", user.id)
      .order("current_period_end", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const subscription: Subscription | null = profile?.stripe_customer_id
    ? latestSubscription
    : null;
  return { profile, subscription };
}

function isProProfile(profile: Profile | null) {
  return profile ? hasProFeature(profile as Parameters<typeof hasProFeature>[0]) : false;
}

export default function BillingPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Read the checkout result once: the effect below strips it from the URL,
  // and React may run the effect twice (StrictMode), so keep it in a ref.
  const checkoutResult = useRef<"success" | "canceled" | "" | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (checkoutResult.current === null) {
      const params = new URLSearchParams(window.location.search);
      checkoutResult.current =
        params.get("success") === "true" ? "success" : params.get("canceled") === "true" ? "canceled" : "";
      if (params.has("success") || params.has("canceled")) {
        window.history.replaceState(null, "", "/dashboard/billing");
      }
    }
    const returningFromCheckout = checkoutResult.current === "success";
    if (checkoutResult.current === "canceled") {
      setMessage("Checkout canceled — no charge was made.");
    }

    async function run() {
      let state = await loadBilling();
      if (cancelled) return;
      setProfile(state.profile);
      setSubscription(state.subscription);
      setLoading(false);

      // Stripe redirects back before its webhook reaches us. Poll until the
      // webhook has upgraded the profile instead of claiming success early.
      if (returningFromCheckout && !isProProfile(state.profile)) {
        setActivating(true);
        const deadline = Date.now() + 30_000;
        while (!cancelled && Date.now() < deadline && !isProProfile(state.profile)) {
          await new Promise((r) => setTimeout(r, 2000));
          state = await loadBilling();
        }
        if (cancelled) return;
        setProfile(state.profile);
        setSubscription(state.subscription);
        setActivating(false);
        if (isProProfile(state.profile)) {
          setMessage("You're now on Pro! Welcome aboard.");
          router.refresh(); // update the sidebar plan badge and usage meter
        } else {
          setMessage(
            "Payment received — your Pro access is still being activated. Refresh in a minute; if it doesn't update, contact support."
          );
        }
      } else if (returningFromCheckout) {
        setMessage("You're now on Pro! Welcome aboard.");
        router.refresh();
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function startRedirect(endpoint: string) {
    setError(null);
    setActionLoading(true);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setError("Network error. Please try again.");
    }
    setActionLoading(false);
  }

  const handleUpgrade = () => startRedirect("/api/billing/checkout");
  const handleManage = () => startRedirect("/api/billing/portal");

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-48 rounded bg-gray-200" />
        <div className="h-40 rounded-xl bg-gray-200" />
      </div>
    );
  }

  const isPro = isProProfile(profile);
  const isPastDue = subscription?.status === "past_due";
  const isCanceling = subscription?.cancel_at_period_end;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">Billing</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your subscription and payment details.
        </p>
      </div>

      {/* Flash message */}
      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {message}
        </div>
      )}

      {activating && (
        <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Payment received — activating your Pro plan…
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Past-due warning */}
      {isPastDue && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">Payment failed</p>
          <p className="mt-1 text-sm text-red-700">
            Your last payment didn&apos;t go through. Update your payment method to keep
            Pro access.{" "}
            <button
              onClick={handleManage}
              className="underline underline-offset-2"
            >
              Update now
            </button>
          </p>
        </div>
      )}

      {/* Current plan card */}
      <div className="rounded-xl border bg-surface-1 p-6 shadow-edge">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-gray-500">Current plan</p>
            <p className="mt-1 text-xl font-semibold text-gray-900">
              {isPro ? "Pro" : "Free"}
            </p>
            {isPro && (
              <p className="mt-1 text-sm text-gray-500">
                {isCanceling
                  ? `Pro access until ${formatDate(profile?.billing_period_end ?? null)}`
                  : isPastDue
                  ? `Grace period ends ${formatDate(profile?.billing_period_end ?? null)}`
                  : `Renews ${formatDate(profile?.billing_period_end ?? null)}`}
              </p>
            )}
          </div>

          {isPro ? (
            <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">
              Pro
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
              Free
            </span>
          )}
        </div>

        <div className="mt-6 border-t pt-6">
          {isPro ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                Unlimited audits
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                PDF export
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                Weekly scheduled re-audits
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                Email alerts on score drop
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                1-year audit history
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                5 audits per month
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                7-day audit history
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <svg className="h-4 w-4 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 10a.75.75 0 01.75-.75h10.5a.75.75 0 010 1.5H4.75A.75.75 0 014 10z" clipRule="evenodd" />
                </svg>
                No PDF export
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <svg className="h-4 w-4 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 10a.75.75 0 01.75-.75h10.5a.75.75 0 010 1.5H4.75A.75.75 0 014 10z" clipRule="evenodd" />
                </svg>
                No scheduled monitoring
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 border-t pt-6">
          {isPro || isPastDue ? (
            <button
              onClick={handleManage}
              disabled={actionLoading}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {actionLoading
                ? "Redirecting…"
                : isPastDue
                ? "Update payment method"
                : "Manage subscription"}
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <button
                onClick={handleUpgrade}
                disabled={actionLoading || activating}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 btn-glow"
              >
                {actionLoading ? "Redirecting…" : activating ? "Activating…" : "Upgrade to Pro — $19/month"}
              </button>
              <span className="text-xs text-gray-400">Cancel anytime</span>
            </div>
          )}
        </div>
      </div>

      {/* Billing history note */}
      {isPro && (
        <p className="text-sm text-gray-500">
          To view invoices and payment history,{" "}
          <button
            onClick={handleManage}
            className="text-indigo-600 underline underline-offset-2 hover:text-indigo-700"
          >
            open the billing portal
          </button>
          .
        </p>
      )}
    </div>
  );
}
