import { cleanDescription } from "@/lib/pagespeed/parser";

type Issue = {
  category: "performance" | "seo" | "accessibility" | "best_practices" | "html";
  title: string;
  description: string;
  impact: "critical" | "high" | "medium" | "low";
};

const CATEGORY_LABELS: Record<Issue["category"], string> = {
  performance: "Performance",
  seo: "SEO",
  accessibility: "Accessibility",
  best_practices: "Best Practices",
  html: "HTML",
};

const IMPACT_STYLES: Record<Issue["impact"], { badge: string; dot: string }> = {
  critical: { badge: "bg-red-100 text-red-700",    dot: "bg-red-500"    },
  high:     { badge: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  medium:   { badge: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  low:      { badge: "bg-gray-100 text-gray-600",   dot: "bg-gray-400"   },
};

type Props = {
  issues: Issue[];
};

export default function IssueList({ issues }: Props) {
  if (issues.length === 0) {
    return (
      <div className="rounded-xl border bg-green-50 p-6 text-center">
        <p className="text-sm font-medium text-green-700">No issues found</p>
        <p className="mt-1 text-xs text-green-600">
          Your site passed all checks we ran.
        </p>
      </div>
    );
  }

  // Group by category
  const grouped = issues.reduce<Record<string, Issue[]>>((acc, issue) => {
    const key = issue.category;
    if (!acc[key]) acc[key] = [];
    acc[key].push(issue);
    return acc;
  }, {});

  const categoryOrder: Issue["category"][] = [
    "performance",
    "seo",
    "accessibility",
    "best_practices",
    "html",
  ];

  return (
    <div className="space-y-6">
      {categoryOrder.map((cat) => {
        const catIssues = grouped[cat];
        if (!catIssues?.length) return null;

        return (
          <div key={cat}>
            <h3 className="mb-3 text-sm font-semibold text-gray-700">
              {CATEGORY_LABELS[cat]}{" "}
              <span className="ml-1 font-normal text-gray-400">
                ({catIssues.length})
              </span>
            </h3>
            <div className="divide-y rounded-xl border bg-surface-1">
              {catIssues.map((issue, i) => {
                const styles = IMPACT_STYLES[issue.impact];
                return (
                  <div key={i} className="flex items-start gap-3 p-4">
                    <div className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${styles.dot}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">
                          {issue.title}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${styles.badge}`}
                        >
                          {issue.impact}
                        </span>
                      </div>
                      {issue.description && (
                        <p className="mt-1 text-xs text-gray-500 leading-relaxed">
                          {cleanDescription(issue.description)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
