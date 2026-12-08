import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getAuditsUsedThisMonth,
  getCurrentUser,
  getProfile,
  getServiceClient,
} from "@/lib/supabase/session";
import AuditCard from "@/components/audit/AuditCard";
import UsageMeter from "@/components/billing/UsageMeter";
import { FREE_AUDIT_LIMIT, hasProFeature } from "@/lib/utils/tier";
import { effectiveStatus, historyCutoff, FREE_HISTORY_DAYS } from "@/lib/utils/audit";

type Scores = {
  performance: number | null;
  seo: number | null;
  accessibility: number | null;
  best_practices: number | null;
};

type Audit = {
  id: string;
  url: string;
  status: "pending" | "complete" | "failed";
  scores: Scores | null;
  created_at: string;
};

export default async function DashboardPage() {
  // Shared with the layout: these resolve once per request
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const [profile, monthCount] = await Promise.all([
    getProfile(user.id),
    getAuditsUsedThisMonth(user.id),
  ]);

  const isPro = profile ? hasProFeature(profile) : false;
  const auditsUsed = isPro ? 0 : monthCount;

  const { data: audits } = await getServiceClient()
    .from("audits")
    .select("id, url, status, scores, created_at")
    .eq("user_id", user.id)
    .gte("created_at", historyCutoff(isPro))
    .order("created_at", { ascending: false })
    .limit(100);

  const typedAudits = ((audits ?? []) as Audit[]).map((a) => ({
    ...a,
    status: effectiveStatus(a),
  }));

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">Audits</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {typedAudits.length === 0
              ? "No audits yet. Run your first one below."
              : `${typedAudits.length} audit${typedAudits.length === 1 ? "" : "s"}${
                  isPro ? "" : ` in the last ${FREE_HISTORY_DAYS} days`
                }`}
          </p>
        </div>
        <Link
          href="/dashboard/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 btn-glow"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          New audit
        </Link>
      </div>

      {/* Usage meter (always show) */}
      <UsageMeter used={auditsUsed} limit={FREE_AUDIT_LIMIT} isPro={isPro} />

      {/* Upgrade nudge at ≥3 audits on free */}
      {!isPro && auditsUsed >= 3 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-indigo-800">
                You&apos;ve used {auditsUsed} of {FREE_AUDIT_LIMIT} audits this month
              </p>
              <p className="mt-0.5 text-xs text-indigo-600">
                Upgrade to Pro for unlimited audits, PDF export, and weekly monitoring.
              </p>
            </div>
            <Link
              href="/dashboard/billing"
              className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 btn-glow"
            >
              Upgrade — $19/mo
            </Link>
          </div>
        </div>
      )}

      {/* Audit list */}
      {typedAudits.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center">
          <svg
            className="mx-auto h-10 w-10 text-gray-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
            />
          </svg>
          <p className="mt-4 text-sm font-medium text-gray-500">No audits yet</p>
          <p className="mt-1 text-xs text-gray-400">
            Enter a URL to run your first performance, SEO &amp; accessibility audit.
          </p>
          <Link
            href="/dashboard/new"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 btn-glow"
          >
            Run first audit
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {typedAudits.map((audit) => (
            <AuditCard
              key={audit.id}
              id={audit.id}
              url={audit.url}
              status={audit.status}
              scores={audit.scores}
              createdAt={audit.created_at}
            />
          ))}
        </div>
      )}
    </div>
  );
}
