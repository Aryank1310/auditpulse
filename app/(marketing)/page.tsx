import Link from "next/link";
import { ArrowRight, Check, Lock, X } from "lucide-react";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";

// ── Static data ───────────────────────────────────────────────────────────────

const CHECKS = [
  { category: "Performance", items: ["LCP · INP · CLS · FCP", "Total Blocking Time", "Unused CSS/JS", "Image optimisation"] },
  { category: "SEO",         items: ["Meta title & description", "Open Graph tags", "robots.txt & sitemap", "Canonical URL"] },
  { category: "Accessibility", items: ["Alt text on images", "Color contrast ratio", "ARIA attributes", "Heading structure"] },
  { category: "Best Practices", items: ["HTTPS enforced", "No document.write", "HTTP/2 support", "Deprecated APIs"] },
];

const STEPS = [
  { n: "01", title: "Paste any URL", body: "Enter a full web address — homepage, blog post, landing page, anything publicly accessible." },
  { n: "02", title: "We run 20+ checks", body: "Google PageSpeed Insights runs mobile and desktop in parallel. We parse 40+ Lighthouse audits in under 20 seconds." },
  { n: "03", title: "Get a prioritised report", body: "Critical issues first. Plain-English fixes. Mobile vs desktop Core Web Vitals side by side." },
];

const METRICS = [
  { value: "20+", label: "audit checks per run" },
  { value: "<20s", label: "avg. time to results" },
  { value: "4", label: "score categories" },
  { value: "$0", label: "to get started" },
];

const FREE_FEATURES    = ["5 audits / month", "All 20+ checks", "Performance, SEO, Accessibility & Best Practices", "7-day history"];
const PRO_FEATURES     = ["Unlimited audits", "PDF export", "Weekly scheduled re-audits", "Email alerts on score drop", "1-year history", "Priority support"];

// Same thresholds the real report uses (components/audit/ScoreRing.tsx)
function tone(score: number) {
  if (score >= 90) return "#3fd47f";
  if (score >= 50) return "#f2801f";
  return "#e5484d";
}

// ── Product mock: the real report, rendered as live HTML ──────────────────────

function Ring({ value, label, delay }: { value: number; label: string; delay: number }) {
  const r = 26;
  const circ = 2 * Math.PI * r;
  const color = tone(value);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-[68px] w-[68px]">
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="#1e2023" strokeWidth="5" />
          <circle
            cx="32" cy="32" r={r}
            fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ - (value / 100) * circ}
            className="animate-ring-fill"
            style={{ ["--ring-circ" as string]: `${circ}`, animationDelay: `${delay}s` }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-semibold tabular-nums" style={{ color }}>
          {value}
        </span>
      </div>
      <span className="text-[11px] font-medium text-gray-500">{label}</span>
    </div>
  );
}

function ReportFrame() {
  const vitals = [
    { metric: "LCP", mobile: "3.1 s", desktop: "1.4 s", m: "#f2801f", d: "#3fd47f" },
    { metric: "INP", mobile: "240 ms", desktop: "90 ms", m: "#f2801f", d: "#3fd47f" },
    { metric: "CLS", mobile: "0.27", desktop: "0.04", m: "#e5484d", d: "#3fd47f" },
  ];
  const issues = [
    { impact: "Critical", cls: "bg-red-100 text-red-700", dot: "bg-red-500", title: "Eliminate render-blocking resources", fix: "Defer 3 stylesheets in <head> — about 1.2 s off LCP" },
    { impact: "High", cls: "bg-orange-100 text-orange-700", dot: "bg-orange-500", title: "Reduce unused JavaScript", fix: "148 KiB never runs on first load — split the vendor bundle" },
    { impact: "Medium", cls: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500", title: "Document has no meta description", fix: "Add a 150-character summary for search results" },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-hairline-strong bg-surface-1 shadow-panel">
      {/* window bar */}
      <div className="flex items-center gap-3 border-b border-hairline bg-surface-2/60 px-4 py-3">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
        </div>
        <div className="mx-auto flex min-w-0 max-w-sm flex-1 items-center gap-2 rounded-md border border-hairline bg-canvas px-3 py-1 font-mono text-[11px] text-gray-500">
          <Lock className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">auditpulse.app/dashboard/audits/7f3c</span>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 font-mono text-[10px] text-green-700 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
          Complete · 14.2s
        </span>
      </div>

      <div className="grid gap-px bg-hairline lg:grid-cols-[1.05fr_1fr]">
        {/* scores + vitals */}
        <div className="bg-surface-1 p-5 sm:p-7">
          <div className="flex items-baseline justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">Audit report</p>
              <p className="mt-1.5 truncate font-display text-lg font-semibold text-gray-900">example.com/pricing</p>
            </div>
            <span className="flex-shrink-0 rounded-md border border-hairline px-2 py-1 font-mono text-[10px] text-gray-500">Mobile · Desktop</span>
          </div>

          <div className="mt-7 grid grid-cols-4 gap-2">
            <Ring value={64} label="Performance" delay={0.35} />
            <Ring value={96} label="SEO" delay={0.45} />
            <Ring value={91} label="Accessibility" delay={0.55} />
            <Ring value={83} label="Best Practices" delay={0.65} />
          </div>

          <div className="mt-7 overflow-hidden rounded-lg border border-hairline">
            <div className="grid grid-cols-3 border-b border-hairline bg-surface-2/60 px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-gray-500">
              <span>Core Web Vitals</span>
              <span className="text-right">Mobile</span>
              <span className="text-right">Desktop</span>
            </div>
            {vitals.map((v) => (
              <div key={v.metric} className="grid grid-cols-3 items-center border-b border-hairline px-4 py-2.5 last:border-0">
                <span className="text-xs font-medium text-gray-700">{v.metric}</span>
                <span className="flex items-center justify-end gap-2 font-mono text-xs text-gray-800">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: v.m }} />
                  {v.mobile}
                </span>
                <span className="flex items-center justify-end gap-2 font-mono text-xs text-gray-800">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: v.d }} />
                  {v.desktop}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* prioritised issues */}
        <div className="bg-surface-1 p-5 sm:p-7">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Fix first</p>
            <span className="font-mono text-[11px] text-gray-500">12 issues</span>
          </div>
          <ol className="mt-4 space-y-2.5">
            {issues.map((i, idx) => (
              <li key={i.title} className="rounded-lg border border-hairline bg-surface-2/50 p-3.5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[11px] text-gray-400">0{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${i.cls}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${i.dot}`} />
                        {i.impact}
                      </span>
                      <span className="text-[13px] font-medium text-gray-900">{i.title}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-500">{i.fix}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex items-center justify-between rounded-lg border border-dashed border-hairline-strong px-3.5 py-2.5">
            <span className="text-xs text-gray-500">9 more, grouped by category</span>
            <span className="font-mono text-[11px] text-signal-400">Export PDF</span>
          </div>
        </div>
      </div>

      {/* the "pulse": one scan line sweeps the report a few times on load */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-12 h-10 animate-scan bg-gradient-to-b from-transparent via-signal-500/10 to-transparent [animation-iteration-count:3]" />
    </div>
  );
}

// ── Pipeline diagram: one input, the engine, two parallel lanes, one report ────

function Pipeline() {
  const lanes = ["M 170 60 C 240 60, 250 30, 330 30", "M 170 60 C 240 60, 250 90, 330 90"];
  const out = ["M 470 30 C 550 30, 560 60, 630 60", "M 470 90 C 550 90, 560 60, 630 60"];
  return (
    <div className="panel overflow-x-auto p-6 sm:p-8">
      <svg viewBox="0 0 800 120" className="h-auto w-full min-w-[640px]" role="img" aria-label="A URL goes to AuditPulse, which runs mobile and desktop Lighthouse audits in parallel and merges them into one report">
        <defs>
          <linearGradient id="wire" x1="0" x2="1">
            <stop offset="0" stopColor="#2c2e33" />
            <stop offset="1" stopColor="#3a3d44" />
          </linearGradient>
        </defs>
        {[...lanes, ...out].map((d) => (
          <path key={d} d={d} fill="none" stroke="url(#wire)" strokeWidth="1.5" />
        ))}
        <path d="M 100 60 L 170 60" stroke="#2c2e33" strokeWidth="1.5" />
        <path d="M 700 60 L 720 60" stroke="#2c2e33" strokeWidth="1.5" />
        {[...lanes, ...out].map((d, i) => (
          <circle key={`p${i}`} r="3" fill="#7aa4ff" className="pulse-dot">
            <animateMotion dur="2.8s" begin={`${(i % 2) * 0.35 + (i > 1 ? 1.2 : 0)}s`} repeatCount="indefinite" path={d} />
          </circle>
        ))}

        {/* nodes */}
        <g fontFamily="var(--font-mono)" fontSize="11">
          <rect x="10" y="42" width="90" height="36" rx="8" fill="#141518" stroke="#2c2e33" />
          <text x="55" y="64" textAnchor="middle" fill="#a8adb6">your URL</text>

          <rect x="118" y="36" width="52" height="48" rx="10" fill="#111d36" stroke="#2a4a8f" />
          <path d="M126 61h7l3-8 5 15 3-9h8" fill="none" stroke="#7aa4ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

          <rect x="330" y="14" width="140" height="32" rx="8" fill="#141518" stroke="#2c2e33" />
          <text x="400" y="34" textAnchor="middle" fill="#d0d4db">Lighthouse · mobile</text>
          <rect x="330" y="74" width="140" height="32" rx="8" fill="#141518" stroke="#2c2e33" />
          <text x="400" y="94" textAnchor="middle" fill="#d0d4db">Lighthouse · desktop</text>

          <rect x="630" y="38" width="90" height="44" rx="10" fill="#0b1810" stroke="#1f6b40" />
          <text x="675" y="64" textAnchor="middle" fill="#62e29a">report</text>
          <rect x="720" y="46" width="70" height="28" rx="7" fill="#141518" stroke="#2c2e33" />
          <text x="755" y="64" textAnchor="middle" fill="#8b909a">PDF</text>
        </g>
      </svg>
    </div>
  );
}

// ── Feature visuals ───────────────────────────────────────────────────────────

function VitalsBars() {
  const rows = [
    { k: "LCP", v: 62, c: "#f2801f", t: "3.1 s" },
    { k: "INP", v: 38, c: "#3fd47f", t: "120 ms" },
    { k: "CLS", v: 80, c: "#e5484d", t: "0.27" },
    { k: "TBT", v: 48, c: "#f2801f", t: "420 ms" },
  ];
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.k} className="grid grid-cols-[36px_1fr_56px] items-center gap-3 font-mono text-[11px]">
          <span className="text-gray-500">{r.k}</span>
          <span className="relative h-1.5 overflow-hidden rounded-full bg-gray-200">
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${r.v}%`, background: r.c }} />
          </span>
          <span className="text-right text-gray-700">{r.t}</span>
        </div>
      ))}
    </div>
  );
}

function SerpPreview() {
  return (
    <div className="rounded-lg border border-hairline bg-canvas p-4">
      <p className="truncate font-mono text-[11px] text-gray-500">example.com › pricing</p>
      <p className="mt-1 truncate text-[15px] text-signal-400">Pricing — Example</p>
      <p className="mt-1 text-xs leading-relaxed text-gray-400">
        <span className="rounded bg-yellow-100 px-1 text-yellow-700">No description</span>{" "}
        search engines will pick a snippet from the page…
      </p>
    </div>
  );
}

function ContrastPair() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border border-hairline p-4" style={{ background: "#f5f6f7" }}>
        <p className="font-display text-2xl font-semibold" style={{ color: "#a8adb6" }}>Aa</p>
        <p className="mt-2 flex items-center gap-1 font-mono text-[11px] text-red-600"><X className="h-3 w-3" /> 2.3 : 1</p>
      </div>
      <div className="rounded-lg border border-hairline p-4" style={{ background: "#f5f6f7" }}>
        <p className="font-display text-2xl font-semibold" style={{ color: "#16171a" }}>Aa</p>
        <p className="mt-2 flex items-center gap-1 font-mono text-[11px] text-green-300"><Check className="h-3 w-3" /> 17.4 : 1</p>
      </div>
    </div>
  );
}

function PracticeList() {
  const rows = [
    { t: "HTTPS enforced", ok: true },
    { t: "Served over HTTP/2", ok: true },
    { t: "Uses document.write()", ok: false },
  ];
  return (
    <ul className="divide-y divide-hairline rounded-lg border border-hairline">
      {rows.map((r) => (
        <li key={r.t} className="flex items-center justify-between px-3.5 py-2.5 font-mono text-[11px]">
          <span className="text-gray-700">{r.t}</span>
          {r.ok ? (
            <span className="flex items-center gap-1 text-green-700"><Check className="h-3 w-3" /> pass</span>
          ) : (
            <span className="flex items-center gap-1 text-red-700"><X className="h-3 w-3" /> fail</span>
          )}
        </li>
      ))}
    </ul>
  );
}

const VISUALS: Record<string, () => JSX.Element> = {
  Performance: VitalsBars,
  SEO: SerpPreview,
  Accessibility: ContrastPair,
  "Best Practices": PracticeList,
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-gray-900">
      <SiteNav />

      <main>
        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-280px] h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-signal-600/15 blur-[120px]" />

          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24" data-enter>
            <p className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-surface-1/80 px-3 py-1 font-mono text-[11px] text-gray-600">
              <span className="h-1.5 w-1.5 animate-blink rounded-full bg-green-500" />
              Free · No credit card needed
            </p>

            <h1 className="display-xl mt-7">
              Audit any website.
              <br />
              <span className="text-gray-500">Fix what matters first.</span>
            </h1>

            <div className="mt-8 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
              <p className="max-w-xl text-[17px] leading-relaxed text-gray-600">
                Performance, SEO, and accessibility scores powered by Google Lighthouse.
                Prioritised issues with plain-English fixes — not a wall of raw data.
              </p>
              <div>
                <div className="flex flex-wrap gap-3">
                  <Link href="/signup" className="btn-primary group">
                    Start auditing free
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link href="/pricing" className="btn-secondary">
                    See pricing
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-14 sm:mt-16">
              <ReportFrame />
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline sm:grid-cols-4">
              {METRICS.map(({ value, label }) => (
                <div key={label} className="bg-canvas px-5 py-5">
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-display text-3xl font-semibold tracking-tight text-gray-900">{value}</dd>
                  <dd className="mt-1 text-xs text-gray-500">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── How it works ──────────────────────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-16 border-t border-hairline py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
              <div>
                <p className="eyebrow">How it works</p>
                <h2 className="display-lg mt-4">From URL to fix list in three steps.</h2>
              </div>
              <p className="max-w-md text-[15px] leading-relaxed text-gray-500 lg:justify-self-end">
                Mobile and desktop audits run side by side, then merge into one report ranked by impact.
              </p>
            </div>

            <div className="mt-14">
              <Pipeline />
            </div>

            <ol className="mt-6 grid gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-3">
              {STEPS.map(({ n, title, body }) => (
                <li key={n} className="bg-canvas p-7">
                  <span className="font-mono text-xs text-signal-400">{n}</span>
                  <h3 className="mt-4 text-lg font-semibold text-gray-900">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-500">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Features / what gets checked ──────────────────────────────── */}
        <section id="features" className="scroll-mt-16 border-t border-hairline bg-surface-1/40 py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
              <div>
                <p className="eyebrow">What gets checked</p>
                <h2 className="display-lg mt-4">20+ checks across 4 categories.</h2>
              </div>
              <p className="max-w-md text-[15px] leading-relaxed text-gray-500 lg:justify-self-end">
                Powered by Google Lighthouse — the same engine Chrome DevTools uses.
              </p>
            </div>

            <div className="mt-14 grid gap-4 md:grid-cols-2">
              {CHECKS.map(({ category, items }) => {
                const Visual = VISUALS[category];
                return (
                  <article key={category} className="panel flex flex-col p-6 transition-colors hover:border-hairline-strong sm:p-8">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-semibold text-gray-900">{category}</h3>
                      <span className="font-mono text-[11px] text-gray-400">{items.length} checks</span>
                    </div>
                    <div className="mt-6">
                      <Visual />
                    </div>
                    <ul className="mt-6 grid grid-cols-1 gap-x-4 gap-y-2.5 border-t border-hairline pt-5 sm:grid-cols-2">
                      {items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm text-gray-600">
                          <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-signal-400" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Pricing preview ───────────────────────────────────────────── */}
        <section id="pricing" className="scroll-mt-16 border-t border-hairline py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
              <div>
                <p className="eyebrow">Pricing</p>
                <h2 className="display-lg mt-4">Simple, transparent pricing.</h2>
              </div>
              <p className="max-w-md text-[15px] leading-relaxed text-gray-500 lg:justify-self-end">
                Start for free. Upgrade when you need more.
              </p>
            </div>

            <div className="mt-14 grid gap-4 md:grid-cols-2">
              <div className="panel flex flex-col p-8">
                <p className="text-sm font-medium text-gray-500">Free</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-display text-5xl font-semibold tracking-tight text-gray-900">$0</span>
                  <span className="text-gray-500">/month</span>
                </div>
                <p className="mt-3 text-sm text-gray-500">Perfect for checking your own site.</p>
                <ul className="mt-7 flex-1 space-y-3 border-t border-hairline pt-6">
                  {FREE_FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-gray-500" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className="btn-secondary mt-8 w-full">
                  Get started free
                </Link>
              </div>

              <div className="relative flex flex-col overflow-hidden rounded-xl border border-signal-300 bg-surface-2 p-8 shadow-panel">
                <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-signal-600/20 blur-3xl" />
                <div className="relative flex items-center justify-between">
                  <p className="text-sm font-medium text-signal-400">Pro</p>
                  <span className="rounded-full border border-signal-300 bg-signal-100 px-2.5 py-0.5 font-mono text-[10px] text-signal-800">
                    Most popular
                  </span>
                </div>
                <div className="relative mt-3 flex items-baseline gap-1">
                  <span className="font-display text-5xl font-semibold tracking-tight text-gray-900">$19</span>
                  <span className="text-gray-500">/month</span>
                </div>
                <p className="relative mt-3 text-sm text-gray-500">For agencies and power users.</p>
                <ul className="relative mt-7 flex-1 space-y-3 border-t border-hairline-strong pt-6">
                  {PRO_FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-signal-400" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className="btn-primary relative mt-8 w-full">
                  Start free — upgrade to Pro
                </Link>
              </div>
            </div>
            <p className="mt-6 text-xs text-gray-400">
              All prices in USD. Cancel anytime — no questions asked.
            </p>
          </div>
        </section>

        {/* ── Final CTA ─────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden border-t border-hairline py-28 sm:py-40">
          <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_70%_at_50%_100%,black,transparent)]" />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="display-xl max-w-4xl">
              Paste a URL.
              <br />
              <span className="text-signal-400">Get the fix list.</span>
            </h2>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <Link href="/signup" className="btn-primary group !px-6 !py-3">
                Start auditing free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <p className="text-sm text-gray-500">5 free audits every month. No credit card.</p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
