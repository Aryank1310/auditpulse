import Link from "next/link";

type Props = {
  used: number;
  limit: number; // 5 for free; Infinity-equivalent for pro (pass -1)
  isPro: boolean;
};

export default function UsageMeter({ used, limit, isPro }: Props) {
  if (isPro) {
    return (
      <div className="rounded-xl border bg-indigo-50 p-4">
        <div className="flex items-center gap-2">
          <svg className="h-4 w-4 text-indigo-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
          </svg>
          <span className="text-sm font-medium text-indigo-700">Pro — unlimited audits</span>
        </div>
      </div>
    );
  }

  const pct = Math.min(100, (used / limit) * 100);
  const remaining = Math.max(0, limit - used);
  const isNearLimit = pct >= 60;
  const isAtLimit = remaining === 0;

  const barColor = isAtLimit
    ? "bg-red-500"
    : isNearLimit
    ? "bg-orange-400"
    : "bg-indigo-500";

  return (
    <div className="rounded-xl border bg-surface-1 p-4 shadow-edge">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">Audits this month</span>
        <span className="text-sm font-semibold text-gray-900">
          {used} / {limit}
        </span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={`h-2 rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-gray-500">
        {isAtLimit ? (
          <>
            <span className="font-medium text-red-600">Limit reached.</span>{" "}
            Resets on the 1st, or{" "}
            <Link href="/dashboard/billing" className="text-indigo-600 underline underline-offset-2">
              upgrade to Pro
            </Link>
            .
          </>
        ) : (
          <>
            {remaining} {remaining === 1 ? "audit" : "audits"} remaining.{" "}
            {isNearLimit && (
              <Link href="/dashboard/billing" className="text-indigo-600 underline underline-offset-2">
                Upgrade for unlimited
              </Link>
            )}
          </>
        )}
      </p>
    </div>
  );
}
