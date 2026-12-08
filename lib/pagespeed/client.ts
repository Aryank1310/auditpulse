export type PageSpeedStrategy = "mobile" | "desktop";

// null = Lighthouse couldn't measure this category (e.g. the page never
// painted). Never coerce to 0: a fake 0 looks like a broken site and would
// trigger false score-drop alerts.
export type Score = number | null;

export type PageSpeedResult = {
  strategy: PageSpeedStrategy;
  scores: {
    performance: Score;
    seo: Score;
    accessibility: Score;
    best_practices: Score;
  };
  // Human-readable reasons for any category that couldn't be scored
  warnings: string[];
  // Raw audits map from Lighthouse — used by parser.ts
  audits: Record<string, LighthouseAudit>;
  // Core Web Vitals and timing metrics
  metrics: {
    lcp: number | null;   // Largest Contentful Paint (ms)
    inp: number | null;   // Interaction to Next Paint (ms)
    cls: number | null;   // Cumulative Layout Shift (unitless)
    fcp: number | null;   // First Contentful Paint (ms)
    tbt: number | null;   // Total Blocking Time (ms)
    si: number | null;    // Speed Index (ms)
    tti: number | null;   // Time to Interactive (ms)
  };
};

export type LighthouseAudit = {
  id: string;
  title: string;
  description: string;
  score: number | null;
  scoreDisplayMode: string;
  displayValue?: string;
  errorMessage?: string;
  details?: unknown;
};

/** An audit failure with a message that's safe and useful to show the user. */
export class AuditError extends Error {
  constructor(public userMessage: string, detail?: string) {
    super(detail ? `${userMessage} (${detail})` : userMessage);
    this.name = "AuditError";
  }
}

const PSI_API = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

// Heavy sites (news, e-commerce) regularly take 40–90s in Lighthouse.
// Audits run in the background, so we can afford to wait.
const REQUEST_TIMEOUT_MS = 120_000;
// Transient failures (rate limits, Google 5xx) are retried with backoff.
const RETRY_DELAYS_MS = [2_000, 6_000];

const LIGHTHOUSE_ERRORS: Record<string, string> = {
  NO_FCP: "The page didn't show any content to Google's test browser. It may block automated visitors or render a blank page.",
  NO_LCP: "The page didn't show any content to Google's test browser. It may block automated visitors or render a blank page.",
  // PSI reports a nonexistent domain the same way (net::ERR_CONNECTION_FAILED)
  FAILED_DOCUMENT_REQUEST: "Google couldn't load the page. Check the domain is spelled correctly and the site is up.",
  ERRORED_DOCUMENT_REQUEST: "The page returned an error status (like 403 or 500) to Google's test browser.",
  DNS_FAILURE: "That domain doesn't resolve. Check the spelling.",
  INVALID_URL: "Google rejected that URL as invalid.",
  PAGE_HUNG: "The page froze while loading, so it couldn't be audited.",
  NOT_HTML: "That URL isn't a web page (it returned a file or other content).",
};

function lighthouseMessage(text: string): string | null {
  for (const [code, message] of Object.entries(LIGHTHOUSE_ERRORS)) {
    if (text.includes(code)) return message;
  }
  return null;
}

function toScore(val: number | null | undefined): Score {
  return typeof val === "number" ? Math.round(val * 100) : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchPageSpeed(query: string): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${PSI_API}?${query}`, {
        cache: "no-store", // results must be fresh per audit run
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new AuditError(
          "The site took longer than 2 minutes to load in Google's test browser, so the audit gave up."
        );
      }
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new AuditError("Couldn't reach Google's audit service. Please try again.", String(err));
    }

    if (res.ok) return res.json();

    const body = await res.text();
    // A Lighthouse error about the target page is deterministic — don't retry
    const known = lighthouseMessage(body);
    if (known) throw new AuditError(known, `PSI ${res.status}`);

    const transient = res.status === 429 || res.status >= 500;
    if (transient && attempt < RETRY_DELAYS_MS.length) {
      await sleep(RETRY_DELAYS_MS[attempt]);
      continue;
    }
    if (res.status === 429) {
      throw new AuditError("Google's audit service is busy right now. Please try again in a minute.", "PSI 429");
    }
    if (res.status === 400) {
      throw new AuditError("Google couldn't audit that URL. Check that it opens in a browser.", body.slice(0, 200));
    }
    throw new AuditError("Google's audit service returned an error. Please try again.", `PSI ${res.status}: ${body.slice(0, 200)}`);
  }
}

export async function runPageSpeed(
  url: string,
  strategy: PageSpeedStrategy = "mobile"
): Promise<PageSpeedResult> {
  const params = new URLSearchParams({ url, strategy, category: "performance" });
  params.append("category", "seo");
  params.append("category", "accessibility");
  params.append("category", "best-practices");

  if (process.env.GOOGLE_PSI_API_KEY) {
    params.set("key", process.env.GOOGLE_PSI_API_KEY);
  }

  const data = (await fetchPageSpeed(params.toString())) as {
    lighthouseResult?: {
      runtimeError?: { code?: string; message?: string };
      categories?: Record<string, { score?: number | null }>;
      audits?: Record<string, LighthouseAudit>;
    };
  };

  const lh = data.lighthouseResult;
  if (!lh) throw new AuditError("Google returned an empty result. Please try again.");

  const runtimeCode = lh.runtimeError?.code;
  if (runtimeCode && runtimeCode !== "NO_ERROR") {
    throw new AuditError(
      LIGHTHOUSE_ERRORS[runtimeCode] ?? `Lighthouse couldn't audit this page (${runtimeCode}).`,
      lh.runtimeError?.message
    );
  }

  const cats = lh.categories ?? {};
  const audits: Record<string, LighthouseAudit> = lh.audits ?? {};

  const scores = {
    performance: toScore(cats["performance"]?.score),
    seo: toScore(cats["seo"]?.score),
    accessibility: toScore(cats["accessibility"]?.score),
    best_practices: toScore(cats["best-practices"]?.score),
  };

  if (Object.values(scores).every((s) => s === null)) {
    throw new AuditError(
      "Lighthouse couldn't score any category for this page. It may block automated visitors."
    );
  }

  const warnings: string[] = [];
  if (scores.performance === null) {
    const reason =
      audits["largest-contentful-paint"]?.errorMessage ??
      audits["first-contentful-paint"]?.errorMessage;
    warnings.push(
      `Performance couldn't be measured on ${strategy}${
        reason ? `: ${lighthouseMessage(reason) ?? reason.split(".")[0]}` : "."
      }`
    );
  }
  for (const [key, label] of [
    ["seo", "SEO"],
    ["accessibility", "Accessibility"],
    ["best_practices", "Best practices"],
  ] as const) {
    if (scores[key] === null) warnings.push(`${label} couldn't be measured on ${strategy}.`);
  }

  // Pull metric numericValues from the metrics audits
  function metric(id: string): number | null {
    const a = audits[id] as unknown as { numericValue?: number };
    return typeof a?.numericValue === "number" ? a.numericValue : null;
  }

  return {
    strategy,
    scores,
    warnings,
    audits,
    metrics: {
      lcp: metric("largest-contentful-paint"),
      inp: metric("interaction-to-next-paint"),
      cls: metric("cumulative-layout-shift"),
      fcp: metric("first-contentful-paint"),
      tbt: metric("total-blocking-time"),
      si:  metric("speed-index"),
      tti: metric("interactive"),
    },
  };
}

export async function runBothStrategies(url: string): Promise<{
  mobile: PageSpeedResult;
  desktop: PageSpeedResult;
}> {
  // Mobile is the canonical score and must succeed. Desktop only feeds the
  // metrics comparison, so a desktop failure shouldn't sink the whole audit.
  const [mobile, desktop] = await Promise.allSettled([
    runPageSpeed(url, "mobile"),
    runPageSpeed(url, "desktop"),
  ]);
  if (mobile.status === "rejected") throw mobile.reason;
  if (desktop.status === "fulfilled") return { mobile: mobile.value, desktop: desktop.value };

  const reason =
    desktop.reason instanceof AuditError ? desktop.reason.userMessage : "it failed";
  return {
    mobile: mobile.value,
    desktop: {
      ...mobile.value,
      strategy: "desktop",
      audits: {},
      warnings: [`Desktop results unavailable: ${reason}`],
      metrics: { lcp: null, inp: null, cls: null, fcp: null, tbt: null, si: null, tti: null },
    },
  };
}
