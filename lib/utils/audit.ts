// ── URL validation ───────────────────────────────────────────────────────────
// PageSpeed can only audit public http(s) sites. Rejecting everything else up
// front gives the user a clear error instead of a failed audit.

const PRIVATE_HOST =
  /^(localhost|.*\.localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+)$/i;

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

export function normalizeAuditUrl(raw: string): UrlCheck {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a URL to audit." };
  if (trimmed.length > 2048) return { ok: false, error: "That URL is too long." };

  // Bare domains get https://; any other explicit scheme is rejected below
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "That doesn't look like a valid URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Only http:// and https:// URLs can be audited." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "URLs with credentials can't be audited." };
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (PRIVATE_HOST.test(host) || host.includes(":")) {
    return { ok: false, error: "Only public websites can be audited (not localhost or private IPs)." };
  }
  if (!host.includes(".") || !/^[a-z0-9.-]+$/i.test(host)) {
    return { ok: false, error: "Enter a public domain, like example.com." };
  }

  parsed.hash = "";
  // Strip trailing slash so "/foo/" and "/foo" are the same audit key
  return { ok: true, url: parsed.toString().replace(/\/$/, "") };
}

// ── pending audits ───────────────────────────────────────────────────────────
// An audit runs in the background of one serverless invocation (max 300s).
// If that invocation is killed, the row stays "pending" forever. Treat
// anything older than this as failed when displaying and counting usage.
export const PENDING_TIMEOUT_MS = 6 * 60 * 1000;

export function effectiveStatus(audit: { status: string; created_at: string }) {
  if (
    audit.status === "pending" &&
    Date.now() - new Date(audit.created_at).getTime() > PENDING_TIMEOUT_MS
  ) {
    return "failed" as const;
  }
  return audit.status as "pending" | "complete" | "failed";
}

// ── history window ───────────────────────────────────────────────────────────
export const FREE_HISTORY_DAYS = 7;
export const PRO_HISTORY_DAYS = 365;

export function historyCutoff(isPro: boolean, now = new Date()): string {
  const days = isPro ? PRO_HISTORY_DAYS : FREE_HISTORY_DAYS;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}
