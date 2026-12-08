import Link from "next/link";

type Scores = {
  performance: number | null;
  seo: number | null;
  accessibility: number | null;
  best_practices: number | null;
};

type Props = {
  id: string;
  url: string;
  status: "pending" | "complete" | "failed";
  scores: Scores | null;
  createdAt: string;
};

function ScorePill({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <span
        title="Couldn't be measured"
        className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500"
      >
        —
      </span>
    );
  }
  const color =
    score >= 90
      ? "bg-green-100 text-green-700"
      : score >= 50
      ? "bg-orange-100 text-orange-700"
      : "bg-red-100 text-red-700";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${color}`}
    >
      {score}
    </span>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function AuditCard({ id, url, status, scores, createdAt }: Props) {
  const displayUrl = url.replace(/^https?:\/\//, "");

  return (
    <Link
      href={`/dashboard/audits/${id}`}
      className="group flex items-center gap-4 lift rounded-xl border bg-surface-1 p-4 shadow-edge hover:border-indigo-300 hover:bg-surface-2"
    >
      {/* Status / favicon area */}
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 group-hover:bg-indigo-50 group-hover:text-indigo-600">
        {status === "pending" ? (
          <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : status === "failed" ? (
          <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
        ) : (
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
          </svg>
        )}
      </div>

      {/* URL + time */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-gray-900 group-hover:text-indigo-700">
          {displayUrl}
        </p>
        <p className="mt-0.5 text-xs text-gray-400">{timeAgo(createdAt)}</p>
      </div>

      {/* Score pills */}
      {status === "complete" && scores ? (
        <div className="hidden items-center gap-1.5 sm:flex">
          <ScorePill score={scores.performance} />
          <ScorePill score={scores.seo} />
          <ScorePill score={scores.accessibility} />
          <ScorePill score={scores.best_practices} />
        </div>
      ) : status === "failed" ? (
        <span className="text-xs text-red-500">Failed</span>
      ) : (
        <span className="text-xs text-gray-400">Running…</span>
      )}

      {/* Arrow */}
      <svg className="h-4 w-4 flex-shrink-0 text-gray-300 group-hover:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}
