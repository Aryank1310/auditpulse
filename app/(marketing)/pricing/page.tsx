"use client";

import Link from "next/link";
import { useState } from "react";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";

const FREE_FEATURES = [
  "5 audits per month",
  "Performance, SEO, Accessibility & Best Practices",
  "Core Web Vitals (LCP, INP, CLS)",
  "Mobile & desktop scores",
  "7-day audit history",
];

const PRO_FEATURES = [
  "Unlimited audits",
  "Everything in Free",
  "PDF export",
  "Weekly scheduled re-audits",
  "Email alerts on score drop",
  "1-year audit history",
  "Priority support",
];

const FAQ = [
  {
    q: "Is there a free trial?",
    a: "Yes — the Free plan is permanent and includes 5 audits per month. No credit card needed.",
  },
  {
    q: "Can I cancel at any time?",
    a: "Yes. Cancel via the billing portal and you keep Pro access until the end of your paid period. No prorated refunds.",
  },
  {
    q: "What happens if my payment fails?",
    a: "We'll notify you by email and give you a 3-day grace period. If payment isn't recovered, your account downgrades to Free — your audit history is preserved.",
  },
  {
    q: "Do you offer refunds?",
    a: "Full refunds are available within 7 days of a charge, no questions asked. Partial-month refunds are not issued.",
  },
  {
    q: "What is the PageSpeed API?",
    a: "We use Google's public PageSpeed Insights API (the same one powering web.dev/measure). No data is stored by Google beyond the API response.",
  },
];

function Check({ pro }: { pro?: boolean }) {
  return (
    <svg
      className={`mt-0.5 h-4 w-4 flex-shrink-0 ${pro ? "text-signal-400" : "text-gray-500"}`}
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <path
        fillRule="evenodd"
        d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-hairline">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full items-center justify-between gap-6 py-5 text-left"
      >
        <span className="text-[15px] font-medium text-gray-800 transition-colors group-hover:text-gray-900">{q}</span>
        <span
          className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border border-hairline-strong text-gray-500 transition-transform duration-300 group-hover:text-gray-900 ${open ? "rotate-45" : ""}`}
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
          </svg>
        </span>
      </button>
      {open && (
        <p className="-mt-1 max-w-2xl pb-6 text-sm leading-relaxed text-gray-500 animate-in fade-in slide-in-from-top-1 duration-300">{a}</p>
      )}
    </div>
  );
}

export default function PricingPage() {
  const [loading, setLoading] = useState(false);

  async function handleUpgrade() {
    setLoading(true);
    try {
      // Try to start a Stripe Checkout — if not logged in, sign up first
      // and land on the billing page afterwards
      const res = await fetch("/api/billing/checkout", { method: "POST" });
      if (res.status === 401) {
        window.location.href = `/signup?next=${encodeURIComponent("/dashboard/billing")}`;
        return;
      }
      const data = await res.json().catch(() => ({}));
      // Already Pro, payment past due, or an error: the billing page shows
      // the current state and the right next step
      window.location.href = data.url ?? "/dashboard/billing";
    } catch {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-gray-900">
      <SiteNav />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-hairline">
          <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_50%_0%,black,transparent)]" />
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-260px] h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-signal-600/15 blur-[120px]" />
          <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pt-24" data-enter>
            <p className="eyebrow">Pricing</p>
            <h1 className="display-xl mt-5 max-w-3xl">
              Simple, transparent pricing
            </h1>
            <p className="mt-5 text-[17px] text-gray-500">
              Start free. Upgrade when you need more. Cancel anytime.
            </p>

            {/* Plans */}
            <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2">

              {/* Free */}
              <div className="panel flex flex-col p-8 sm:p-10">
                <div>
                  <p className="text-sm font-medium text-gray-500">Free</p>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-6xl font-semibold tracking-tight text-gray-900">$0</span>
                    <span className="text-gray-500">/month</span>
                  </div>
                  <p className="mt-3 text-sm text-gray-500">
                    Perfect for checking your own site — no card required.
                  </p>
                </div>

                <ul className="mt-8 flex-1 space-y-3 border-t border-hairline pt-7">
                  {FREE_FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check />
                      {f}
                    </li>
                  ))}
                </ul>

                <Link href="/signup" className="btn-secondary mt-10 w-full !py-3">
                  Get started free
                </Link>
              </div>

              {/* Pro */}
              <div className="relative flex flex-col overflow-hidden rounded-xl border border-signal-300 bg-surface-2 p-8 shadow-panel sm:p-10">
                <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-signal-600/20 blur-3xl" />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-signal-400">Pro</p>
                    <span className="whitespace-nowrap rounded-full border border-signal-300 bg-signal-100 px-2.5 py-0.5 font-mono text-[10px] text-signal-800">
                      Most popular
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-6xl font-semibold tracking-tight text-gray-900">$19</span>
                    <span className="text-gray-500">/month</span>
                  </div>
                  <p className="mt-3 text-sm text-gray-500">
                    For agencies, freelancers, and power users.
                  </p>
                </div>

                <ul className="relative mt-8 flex-1 space-y-3 border-t border-hairline-strong pt-7">
                  {PRO_FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check pro />
                      {f}
                    </li>
                  ))}
                </ul>

                <button
                  onClick={handleUpgrade}
                  disabled={loading}
                  className="btn-primary relative mt-10 w-full !py-3"
                >
                  {loading ? "Redirecting…" : "Upgrade to Pro"}
                </button>
                <p className="relative mt-3 text-center font-mono text-[11px] text-gray-400">
                  Secure checkout via Stripe · Cancel anytime
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Feature comparison table */}
        <section className="border-b border-hairline py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
              <div>
                <p className="eyebrow">Compare</p>
                <h2 className="display-lg mt-4">
                  Full comparison
                </h2>
              </div>
              <div className="overflow-x-auto rounded-xl border border-hairline">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-1">
                      <th className="px-5 py-3.5 text-left font-mono text-[11px] font-medium uppercase tracking-wider text-gray-500">Feature</th>
                      <th className="px-5 py-3.5 text-center font-mono text-[11px] font-medium uppercase tracking-wider text-gray-500">Free</th>
                      <th className="px-5 py-3.5 text-center font-mono text-[11px] font-medium uppercase tracking-wider text-signal-400">Pro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Audits per month", "5", "Unlimited"],
                      ["Performance score", "✓", "✓"],
                      ["SEO score", "✓", "✓"],
                      ["Accessibility score", "✓", "✓"],
                      ["Best Practices score", "✓", "✓"],
                      ["Core Web Vitals", "✓", "✓"],
                      ["Mobile & desktop", "✓", "✓"],
                      ["Audit history", "7 days", "1 year"],
                      ["PDF export", "—", "✓"],
                      ["Scheduled re-audits", "—", "Weekly"],
                      ["Score drop alerts", "—", "✓"],
                      ["Priority support", "—", "✓"],
                    ].map(([feature, free, pro]) => (
                      <tr key={feature} className="border-t border-hairline transition-colors hover:bg-surface-1">
                        <td className="px-5 py-3.5 text-gray-700">{feature}</td>
                        <td className="px-5 py-3.5 text-center text-gray-500">{free}</td>
                        <td className="bg-signal-50/60 px-5 py-3.5 text-center font-medium text-signal-800">{pro}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <div>
              <p className="eyebrow">FAQ</p>
              <h2 className="display-lg mt-4">
                Frequently asked questions
              </h2>
            </div>
            <div className="border-t border-hairline">
              {FAQ.map(({ q, a }) => (
                <FaqItem key={q} q={q} a={a} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
