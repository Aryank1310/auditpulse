// Absolute base URL for links that leave the app (Stripe redirects, emails,
// auth callbacks). Prefer the explicit setting; fall back to Vercel's
// production domain, then localhost for development.
export function appUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

// Only allow same-site relative paths as post-login destinations, so a
// crafted ?redirectTo=https://evil.example can't turn login into an open redirect.
export function safeRedirectPath(raw: unknown, fallback = "/dashboard"): string {
  if (typeof raw !== "string" || raw.length > 512) return fallback;
  // URL parsing strips tabs/newlines and treats "\" like "/", so "/\t/evil.com"
  // or "/\evil.com" would become protocol-relative. Reject those characters.
  if (/[\x00-\x1f\x7f\\]/.test(raw)) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}
