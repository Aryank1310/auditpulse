import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { cleanDescription } from "@/lib/pagespeed/parser";

type Scores = {
  performance: number | null;
  seo: number | null;
  accessibility: number | null;
  best_practices: number | null;
};

type Issue = {
  category: string;
  title: string;
  description: string;
  impact: "critical" | "high" | "medium" | "low";
};

type Props = {
  url: string;
  createdAt: string;
  scores: Scores;
  issues: Issue[];
};

// ── Colors ────────────────────────────────────────────────────────────────────

const INDIGO   = "#4f46e5";
const GREEN    = "#16a34a";
const ORANGE   = "#ea580c";
const RED      = "#dc2626";
const GRAY900  = "#111827";
const GRAY600  = "#4b5563";
const GRAY400  = "#9ca3af";
const GRAY100  = "#f3f4f6";
const WHITE    = "#ffffff";

const IMPACT_COLORS: Record<string, string> = {
  critical: RED,
  high:     ORANGE,
  medium:   "#ca8a04",
  low:      GRAY400,
};

function scoreColor(s: number): string {
  if (s >= 90) return GREEN;
  if (s >= 50) return ORANGE;
  return RED;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  page:        { fontFamily: "Helvetica", fontSize: 10, color: GRAY900, padding: 48 },
  headerBar:   { backgroundColor: INDIGO, marginHorizontal: -48, marginTop: -48, padding: 36, paddingHorizontal: 48, marginBottom: 32 },
  headerTitle: { fontSize: 22, fontFamily: "Helvetica-Bold", color: WHITE },
  headerSub:   { fontSize: 10, color: "#c7d2fe", marginTop: 4 },
  headerDate:  { fontSize: 9, color: "#a5b4fc", marginTop: 2 },

  section:     { marginBottom: 24 },
  sectionTitle:{ fontSize: 13, fontFamily: "Helvetica-Bold", color: GRAY900, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: GRAY100, paddingBottom: 6 },

  scoreRow:    { flexDirection: "row", gap: 12, marginBottom: 8 },
  scoreBox:    { flex: 1, borderRadius: 8, padding: 14, alignItems: "center" },
  scoreNum:    { fontSize: 28, fontFamily: "Helvetica-Bold" },
  scoreLabel:  { fontSize: 8, marginTop: 4, color: GRAY600 },

  issueRow:    { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: GRAY100 },
  issueDot:    { width: 8, height: 8, borderRadius: 4, marginTop: 2, flexShrink: 0 },
  issueTitle:  { fontSize: 10, fontFamily: "Helvetica-Bold", color: GRAY900 },
  issueDesc:   { fontSize: 9, color: GRAY600, marginTop: 2, lineHeight: 1.4 },
  impactBadge: { fontSize: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, color: WHITE, marginTop: 1 },

  catHeader:   { fontSize: 11, fontFamily: "Helvetica-Bold", color: GRAY900, marginTop: 14, marginBottom: 6 },
  footer:      { position: "absolute", bottom: 32, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between" },
  footerText:  { fontSize: 8, color: GRAY400 },
});

// ── Components ────────────────────────────────────────────────────────────────

function ScoreBox({ label, value }: { label: string; value: number | null }) {
  // null = Lighthouse couldn't measure it; show a dash, never a fake 0
  const color = value === null ? GRAY400 : scoreColor(value);
  return (
    <View style={[s.scoreBox, { backgroundColor: color + "15" }]}>
      <Text style={[s.scoreNum, { color }]}>{value === null ? "—" : value}</Text>
      <Text style={s.scoreLabel}>{label}</Text>
    </View>
  );
}

const CATEGORY_ORDER = ["performance", "seo", "accessibility", "best_practices", "html"];
const CATEGORY_LABELS: Record<string, string> = {
  performance:    "Performance",
  seo:            "SEO",
  accessibility:  "Accessibility",
  best_practices: "Best Practices",
  html:           "HTML",
};

// ── Document ──────────────────────────────────────────────────────────────────

export default function AuditReportPDF({ url, createdAt, scores, issues }: Props) {
  const displayUrl = url.replace(/^https?:\/\//, "");
  const dateStr = new Date(createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  // Group issues by category
  const grouped: Record<string, Issue[]> = {};
  for (const issue of issues) {
    if (!grouped[issue.category]) grouped[issue.category] = [];
    grouped[issue.category].push(issue);
  }

  const critCount  = issues.filter((i) => i.impact === "critical").length;
  const highCount  = issues.filter((i) => i.impact === "high").length;

  return (
    <Document title={`AuditPulse Report — ${displayUrl}`} author="AuditPulse">
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.headerBar}>
          <Text style={s.headerTitle}>AuditPulse Audit Report</Text>
          <Text style={s.headerSub}>{displayUrl}</Text>
          <Text style={s.headerDate}>Generated {dateStr}</Text>
        </View>

        {/* Score summary */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Scores</Text>
          <View style={s.scoreRow}>
            <ScoreBox label="Performance"    value={scores.performance} />
            <ScoreBox label="SEO"            value={scores.seo} />
            <ScoreBox label="Accessibility"  value={scores.accessibility} />
            <ScoreBox label="Best Practices" value={scores.best_practices} />
          </View>
          {(critCount > 0 || highCount > 0) && (
            <Text style={{ fontSize: 9, color: RED, marginTop: 6 }}>
              {critCount > 0 ? `${critCount} critical issue${critCount > 1 ? "s" : ""}` : ""}
              {critCount > 0 && highCount > 0 ? "  ·  " : ""}
              {highCount > 0 ? `${highCount} high-impact issue${highCount > 1 ? "s" : ""}` : ""}
            </Text>
          )}
        </View>

        {/* Issues */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>
            Issues &amp; Recommendations ({issues.length})
          </Text>
          {CATEGORY_ORDER.map((cat) => {
            const catIssues = grouped[cat];
            if (!catIssues?.length) return null;
            return (
              <View key={cat}>
                <Text style={s.catHeader}>
                  {CATEGORY_LABELS[cat]} ({catIssues.length})
                </Text>
                {catIssues.map((issue, i) => (
                  <View key={i} style={s.issueRow}>
                    <View style={[s.issueDot, { backgroundColor: IMPACT_COLORS[issue.impact] ?? GRAY400 }]} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={s.issueTitle}>{issue.title}</Text>
                        <View style={[s.impactBadge, { backgroundColor: IMPACT_COLORS[issue.impact] ?? GRAY400 }]}>
                          <Text>{issue.impact}</Text>
                        </View>
                      </View>
                      {issue.description ? (
                        <Text style={s.issueDesc}>{cleanDescription(issue.description)}</Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            );
          })}
        </View>

        {/* Footer */}
        <View style={s.footer} fixed>
          <Text style={s.footerText}>AuditPulse · auditpulse.app</Text>
          <Text style={s.footerText} render={({ pageNumber, totalPages }) =>
            `Page ${pageNumber} of ${totalPages}`
          } />
        </View>
      </Page>
    </Document>
  );
}
