import Link from "next/link";

type Props = {
  status: "past_due" | "canceled";
  periodEnd: string | null;
};

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function BillingBanner({ status, periodEnd }: Props) {
  if (status === "past_due") {
    return (
      <div className="border-b border-red-200 bg-red-50 px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <p className="text-sm text-red-800">
            <span className="font-semibold">Payment failed.</span> Update your
            payment method to keep Pro access.
          </p>
          <Link
            href="/dashboard/billing"
            className="shrink-0 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Fix now
          </Link>
        </div>
      </div>
    );
  }

  if (status === "canceled" && periodEnd) {
    return (
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <p className="text-sm text-amber-800">
            Your subscription is canceled. Pro access continues until{" "}
            <span className="font-semibold">{formatDate(periodEnd)}</span>.
          </p>
          <Link
            href="/dashboard/billing"
            className="shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
          >
            Resubscribe
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
