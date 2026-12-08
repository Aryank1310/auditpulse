import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, getProfile, getServiceClient } from "@/lib/supabase/session";
import { hasProFeature } from "@/lib/utils/tier";
import ScoreRing from "@/components/audit/ScoreRing";
import IssueList from "@/components/audit/IssueList";
import AutoRefresh from "@/components/audit/AutoRefresh";
import {
  effectiveStatus,
  historyCutoff,
  FREE_HISTORY_DAYS,
  PRO_HISTORY_DAYS,
} from "@/lib/utils/audit";

type Metrics = {
  mobile: {
    lcp: number | null;
    inp: number | null;
    cls: number | null;
    fcp: number | null;
    tbt: number | null;
    si: number | null;
    tti: number | null;
  };
  desktop: {
    lcp: number | null;
    inp: number | null;
    cls: number | null;
    fcp: number | null;
    tbt: number | null;
    si: number | null;
    tti: number | null;
  };
};

function formatMs(ms: number | null): string {
  if (ms == null) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.round(ms)} ms`;
}

function formatCls(val: number | null): string {
  if (val == null) return "—";
  return val.toFixed(3);
}

function MetricRow({
  label,
  mobile,
  desktop,
  format,
}: {
  label: string;
  mobile: number | null;
  desktop: number | null;
  format: (v: number | null) => string;
}) {
  return (
    <tr className="border-t">
      <td className="py-2.5 pr-4 text-sm text-gray-600">{label}</td>
      <td className="py-2.5 pr-4 text-sm font-medium text-gray-900 tabular-nums">
        {format(mobile)}
      </td>
      <td className="py-2.5 text-sm font-medium text-gray-900 tabular-nums">
        {format(desktop)}
      </td>
    </tr>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "complete")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
        <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
        Complete
      </span>
    );
  if (status === "pending")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-medium text-yellow-700">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-yellow-500" />
        Running
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
      <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
      Failed
    </span>
  );
}

export default async function AuditReportPage({
  params,
}: {
  params: { id: string };
}) {
  // Shared with the layout: these resolve once per request
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const [profile, { data: audit }] = await Promise.all([
    getProfile(user.id),
    getServiceClient()
      .from("audits")
      .select("*")
      .eq("id", params.id)
      .eq("user_id", user.id)
      .single(),
  ]);

  const isPro = profile ? hasProFeature(profile) : false;

  if (!audit) notFound();

  const status = effectiveStatus(audit);

  // Audits older than the plan's history window are locked, not deleted —
  // upgrading brings them back.
  if (new Date(audit.created_at) < new Date(historyCutoff(isPro))) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-surface-1 p-8 text-center">
        <p className="text-sm font-semibold text-gray-900">This audit is outside your history window</p>
        <p className="mt-2 text-sm text-gray-500">
          {isPro
            ? `Pro keeps ${PRO_HISTORY_DAYS} days of audit history.`
            : `The free plan keeps ${FREE_HISTORY_DAYS} days of history. Upgrade to Pro to see a full year of audits.`}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/dashboard" className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Back to audits
          </Link>
          {!isPro && (
            <Link href="/dashboard/billing" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 btn-glow">
              Upgrade to Pro
            </Link>
          )}
        </div>
      </div>
    );
  }

  const scores = audit.scores as {
    performance: number | null;
    seo: number | null;
    accessibility: number | null;
    best_practices: number | null;
  } | null;

  const issues = (audit.issues as Array<{
    category: "performance" | "seo" | "accessibility" | "best_practices" | "html";
    title: string;
    description: string;
    impact: "critical" | "high" | "medium" | "low";
  }>) ?? [];

  // Metrics are nested inside raw_response
  const raw = audit.raw_response as {
    mobile?: { metrics?: Metrics["mobile"] };
    desktop?: { metrics?: Metrics["desktop"] };
    warnings?: string[];
    error?: string;
  } | null;
  const warnings = raw?.warnings ?? [];
  const failureReason =
    raw?.error ??
    (audit.status === "pending"
      ? "The audit didn't finish in time. The site may be very slow to load."
      : "The site may be unreachable or blocked Google's test browser.");
  const runningForSec = Math.max(
    0,
    Math.round((Date.now() - new Date(audit.created_at).getTime()) / 1000)
  );

  const metrics: Metrics | null =
    raw?.mobile?.metrics && raw?.desktop?.metrics
      ? { mobile: raw.mobile.metrics, desktop: raw.desktop.metrics }
      : null;

  const displayUrl = audit.url.replace(/^https?:\/\//, "");
  const auditDate = new Date(audit.created_at).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const criticalCount = issues.filter((i) => i.impact === "critical").length;
  const highCount = issues.filter((i) => i.impact === "high").length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/dashboard" className="hover:text-gray-700">
              Audits
            </Link>
            <span>/</span>
            <span className="truncate max-w-[300px]">{displayUrl}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-gray-900 break-all">
            {displayUrl}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            <span className="text-xs text-gray-400">{auditDate}</span>
            <a
              href={audit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
            >
              Visit site
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isPro && status === "complete" && (
            <a
              href={`/api/audits/${params.id}/pdf`}
              className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Export PDF
            </a>
          )}
          <Link
            href="/dashboard/new"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 btn-glow"
          >
            Run new audit
          </Link>
        </div>
      </div>

      {/* Pending state */}
      {status === "pending" && (
        <div className="rounded-xl border bg-yellow-50 p-8 text-center">
          <svg className="mx-auto h-8 w-8 animate-spin text-yellow-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="mt-3 text-sm font-medium text-yellow-800">
            Audit in progress…
          </p>
          <p className="mt-1 text-xs text-yellow-600">
            Most sites take 10–30 seconds; large, heavy sites can take 2–3 minutes.
            This page updates automatically — you can leave and come back.
          </p>
          <p className="mt-2 text-xs tabular-nums text-yellow-500">Running for {runningForSec}s</p>
          <AutoRefresh />
        </div>
      )}

      {/* Failed state */}
      {status === "failed" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
          <p className="text-sm font-medium text-red-700">Audit failed</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-red-600">{failureReason}</p>
          <p className="mt-1 text-xs text-red-400">Failed audits don&apos;t count toward your monthly limit.</p>
          <Link
            href="/dashboard/new"
            className="mt-4 inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Try another URL
          </Link>
        </div>
      )}

      {/* Results */}
      {status === "complete" && scores && (
        <>
          {warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <p className="font-medium">Some results couldn&apos;t be measured</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {/* Score rings */}
          <div className="rounded-xl border bg-surface-1 p-6 shadow-edge">
            <div className="flex flex-wrap items-center justify-around gap-6">
              <ScoreRing score={scores.performance} label="Performance" size={96} strokeWidth={8} />
              <ScoreRing score={scores.seo} label="SEO" size={96} strokeWidth={8} />
              <ScoreRing score={scores.accessibility} label="Accessibility" size={96} strokeWidth={8} />
              <ScoreRing score={scores.best_practices} label="Best Practices" size={96} strokeWidth={8} />
            </div>

            {/* Summary row */}
            {(criticalCount > 0 || highCount > 0) && (
              <div className="mt-6 flex flex-wrap gap-3 border-t pt-4">
                {criticalCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    {criticalCount} critical {criticalCount === 1 ? "issue" : "issues"}
                  </span>
                )}
                {highCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                    {highCount} high-impact {highCount === 1 ? "issue" : "issues"}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Core Web Vitals */}
          {metrics && (
            <div className="rounded-xl border bg-surface-1 shadow-edge">
              <div className="border-b px-6 py-4">
                <h2 className="text-sm font-semibold text-gray-900">
                  Core Web Vitals &amp; Timing
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">Mobile vs Desktop</p>
              </div>
              <div className="px-6 py-4">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="pb-2 text-left text-xs font-medium text-gray-400">Metric</th>
                      <th className="pb-2 text-left text-xs font-medium text-gray-400">Mobile</th>
                      <th className="pb-2 text-left text-xs font-medium text-gray-400">Desktop</th>
                    </tr>
                  </thead>
                  <tbody>
                    <MetricRow label="Largest Contentful Paint (LCP)" mobile={metrics.mobile.lcp} desktop={metrics.desktop.lcp} format={formatMs} />
                    <MetricRow label="Interaction to Next Paint (INP)" mobile={metrics.mobile.inp} desktop={metrics.desktop.inp} format={formatMs} />
                    <MetricRow label="Cumulative Layout Shift (CLS)" mobile={metrics.mobile.cls} desktop={metrics.desktop.cls} format={formatCls} />
                    <MetricRow label="First Contentful Paint (FCP)" mobile={metrics.mobile.fcp} desktop={metrics.desktop.fcp} format={formatMs} />
                    <MetricRow label="Total Blocking Time (TBT)" mobile={metrics.mobile.tbt} desktop={metrics.desktop.tbt} format={formatMs} />
                    <MetricRow label="Speed Index (SI)" mobile={metrics.mobile.si} desktop={metrics.desktop.si} format={formatMs} />
                    <MetricRow label="Time to Interactive (TTI)" mobile={metrics.mobile.tti} desktop={metrics.desktop.tti} format={formatMs} />
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Issues */}
          <div>
            <h2 className="mb-4 text-sm font-semibold text-gray-900">
              Issues &amp; Recommendations{" "}
              <span className="font-normal text-gray-400">({issues.length})</span>
            </h2>
            <IssueList issues={issues} />
          </div>
        </>
      )}
    </div>
  );
}
