import type { PageSpeedResult, LighthouseAudit } from "./client";

export type AuditIssue = {
  category: "performance" | "seo" | "accessibility" | "best_practices" | "html";
  title: string;
  description: string;
  impact: "critical" | "high" | "medium" | "low";
};

export type ParsedAudit = {
  scores: PageSpeedResult["scores"];
  issues: AuditIssue[];
  metrics: PageSpeedResult["metrics"];
};

// Lighthouse audit IDs that map to actionable issues
const PERF_AUDITS = [
  "largest-contentful-paint",
  "total-blocking-time",
  "cumulative-layout-shift",
  "first-contentful-paint",
  "speed-index",
  "render-blocking-resources",
  "unused-css-rules",
  "unused-javascript",
  "uses-optimized-images",
  "uses-webp-images",
  "uses-responsive-images",
  "efficient-animated-content",
  "uses-long-cache-ttl",
  "uses-text-compression",
];

const SEO_AUDITS = [
  "meta-description",
  "document-title",
  "crawlable-anchors",
  "is-crawlable",
  "robots-txt",
  "image-alt",
  "hreflang",
  "canonical",
  "font-size",
  "tap-targets",
  "structured-data",
];

const A11Y_AUDITS = [
  "image-alt",
  "button-name",
  "link-name",
  "label",
  "color-contrast",
  "document-title",
  "html-has-lang",
  "landmark-one-main",
  "bypass",
  "heading-order",
  "aria-required-attr",
  "aria-valid-attr",
];

const BP_AUDITS = [
  "is-on-https",
  "no-document-write",
  "uses-http2",
  "geolocation-on-start",
  "doctype",
  "charset",
  "js-libraries",
  "deprecations",
  "errors-in-console",
  "image-aspect-ratio",
  "password-inputs-can-be-pasted-into",
];

function scoreToImpact(score: number | null): AuditIssue["impact"] {
  if (score == null) return "low";
  if (score <= 0.49) return "critical";
  if (score <= 0.74) return "high";
  if (score <= 0.89) return "medium";
  return "low";
}

/**
 * Lighthouse descriptions are markdown ending in a "[Learn more…](url)."
 * link. Drop that link with its trailing period, keep the text of any other
 * links, and tidy the leftover spacing.
 */
export function cleanDescription(md: string): string {
  return md
    .replace(/\s*\[Learn[^\]]*\]\([^)]*\)\s*\.?/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractIssues(
  audits: Record<string, LighthouseAudit>,
  ids: string[],
  category: AuditIssue["category"]
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const id of ids) {
    const audit = audits[id];
    if (!audit) continue;
    // Skip audits that passed (score = 1) or are informational
    if (audit.scoreDisplayMode === "informative" || audit.scoreDisplayMode === "notApplicable") continue;
    if (audit.score === 1) continue;
    // Skip null scores that have no display value (truly N/A)
    if (audit.score === null && !audit.displayValue) continue;

    issues.push({
      category,
      title: audit.title,
      description: cleanDescription(audit.description),
      impact: scoreToImpact(audit.score),
    });
  }

  return issues;
}

export function parseMobileResult(result: PageSpeedResult): ParsedAudit {
  const { audits, scores, metrics } = result;

  const issues: AuditIssue[] = [
    ...extractIssues(audits, PERF_AUDITS, "performance"),
    ...extractIssues(audits, SEO_AUDITS, "seo"),
    ...extractIssues(audits, A11Y_AUDITS, "accessibility"),
    ...extractIssues(audits, BP_AUDITS, "best_practices"),
  ];

  // De-duplicate: same title may appear in multiple category lists
  const seen = new Set<string>();
  const deduped = issues.filter((i) => {
    const key = i.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort: critical first, then high, medium, low
  const order: Record<AuditIssue["impact"], number> = {
    critical: 0, high: 1, medium: 2, low: 3,
  };
  deduped.sort((a, b) => order[a.impact] - order[b.impact]);

  return { scores, issues: deduped, metrics };
}

export function combineResults(
  mobile: PageSpeedResult,
  desktop: PageSpeedResult
): {
  scores: ParsedAudit["scores"];
  issues: AuditIssue[];
  warnings: string[];
  // Slim copy of the run for the audits.raw_response column. The full
  // Lighthouse payload is 0.5–2 MB per audit, which would exhaust the free
  // database tier after a few hundred audits; the app only reads metrics.
  summary: {
    mobile: { scores: PageSpeedResult["scores"]; metrics: PageSpeedResult["metrics"] };
    desktop: { scores: PageSpeedResult["scores"]; metrics: PageSpeedResult["metrics"] };
    warnings: string[];
  };
} {
  // Use mobile scores as the canonical score (matches Google Search ranking signals)
  const parsed = parseMobileResult(mobile);
  const warnings = [...mobile.warnings, ...desktop.warnings];

  return {
    scores: parsed.scores,
    issues: parsed.issues,
    warnings,
    summary: {
      mobile: { scores: mobile.scores, metrics: mobile.metrics },
      desktop: { scores: desktop.scores, metrics: desktop.metrics },
      warnings,
    },
  };
}

// Which categories fell by at least `threshold` points. Categories that
// couldn't be measured in either run are skipped, never treated as 0.
export function droppedCategories(
  prev: Partial<Record<keyof ParsedAudit["scores"], number | null>>,
  next: ParsedAudit["scores"],
  threshold = 10
): (keyof ParsedAudit["scores"])[] {
  return (["performance", "seo", "accessibility", "best_practices"] as const).filter((k) => {
    const a = prev[k];
    const b = next[k];
    return typeof a === "number" && typeof b === "number" && a - b >= threshold;
  });
}
