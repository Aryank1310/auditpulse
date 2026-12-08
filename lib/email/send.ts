import { Resend } from "resend";

import { appUrl } from "@/lib/utils/url";

const resend = new Resend(process.env.RESEND_API_KEY!);

// Resend only sends from domains you've verified. Until one is set up,
// onboarding@resend.dev works but can only deliver to your own Resend email.
const FROM = process.env.EMAIL_FROM ?? "AuditPulse <onboarding@resend.dev>";
const APP_URL = appUrl();

// null = category couldn't be measured for this run
type EmailScores = {
  performance: number | null;
  seo: number | null;
  accessibility: number | null;
  best_practices: number | null;
};

// Resend reports failures in the return value instead of throwing; surface
// them so callers' .catch() and logs actually see delivery problems.
async function deliver(message: Parameters<typeof resend.emails.send>[0]) {
  const { error } = await resend.emails.send(message);
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}

export async function sendPaymentFailedEmail(
  to: string,
  hostedInvoiceUrl: string | null
) {
  await deliver({
    from: FROM,
    to,
    subject: "Action required: your AuditPulse payment failed",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#111827">
        <div style="display:inline-block;background:#4f46e5;color:#fff;font-weight:700;font-size:13px;padding:6px 12px;border-radius:6px;margin-bottom:24px">
          AuditPulse
        </div>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 12px">Your payment didn't go through</h1>
        <p style="color:#6b7280;line-height:1.6;margin:0 0 20px">
          We couldn't process your Pro subscription renewal. You have a <strong>3-day grace period</strong>
          before your account is downgraded to the Free plan — your audit history will be preserved.
        </p>
        ${hostedInvoiceUrl ? `
        <a href="${hostedInvoiceUrl}"
           style="display:inline-block;background:#4f46e5;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none;margin-bottom:20px">
          Update payment method
        </a>` : `
        <a href="${APP_URL}/dashboard/billing"
           style="display:inline-block;background:#4f46e5;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none;margin-bottom:20px">
          Go to billing
        </a>`}
        <p style="color:#9ca3af;font-size:12px;margin:24px 0 0">
          You're receiving this because you have an active AuditPulse Pro subscription.
        </p>
      </div>
    `,
  });
}

export async function sendAuditCompleteEmail(
  to: string,
  auditId: string,
  url: string,
  scores: EmailScores
) {
  const displayUrl = url.replace(/^https?:\/\//, "");
  const reportUrl = `${APP_URL}/dashboard/audits/${auditId}`;

  function scoreColor(s: number) {
    if (s >= 90) return "#16a34a";
    if (s >= 50) return "#ea580c";
    return "#dc2626";
  }

  const scoreHtml = (label: string, value: number | null) =>
    `<div style="text-align:center;padding:12px 16px;background:#f9fafb;border-radius:8px;flex:1">
       <div style="font-size:24px;font-weight:700;color:${value === null ? "#9ca3af" : scoreColor(value)}">${value ?? "—"}</div>
       <div style="font-size:11px;color:#6b7280;margin-top:4px">${label}</div>
     </div>`;

  await deliver({
    from: FROM,
    to,
    subject: `Your audit of ${displayUrl} is ready`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#111827">
        <div style="display:inline-block;background:#4f46e5;color:#fff;font-weight:700;font-size:13px;padding:6px 12px;border-radius:6px;margin-bottom:24px">
          AuditPulse
        </div>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 4px">Your audit is ready</h1>
        <p style="color:#6b7280;margin:0 0 24px;font-size:14px">${displayUrl}</p>
        <div style="display:flex;gap:12px;margin-bottom:28px">
          ${scoreHtml("Performance",    scores.performance)}
          ${scoreHtml("SEO",            scores.seo)}
          ${scoreHtml("Accessibility",  scores.accessibility)}
          ${scoreHtml("Best Practices", scores.best_practices)}
        </div>
        <a href="${reportUrl}"
           style="display:inline-block;background:#4f46e5;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none">
          View full report
        </a>
        <p style="color:#9ca3af;font-size:12px;margin:24px 0 0">
          You're receiving this because you're a Pro subscriber to AuditPulse.
        </p>
      </div>
    `,
  });
}

export async function sendScoreDropEmail(
  to: string,
  auditId: string,
  url: string,
  previous: EmailScores,
  current: EmailScores
) {
  const displayUrl = url.replace(/^https?:\/\//, "");
  const reportUrl = `${APP_URL}/dashboard/audits/${auditId}`;

  type ScoreKey = keyof EmailScores;
  const dropped = (["performance", "seo", "accessibility", "best_practices"] as ScoreKey[])
    .flatMap((k) => {
      const from = previous[k];
      const to = current[k];
      // Unmeasured categories are never reported as a drop
      if (from === null || to === null || from - to < 10) return [];
      return [{
        label: k === "best_practices" ? "Best Practices" : k.charAt(0).toUpperCase() + k.slice(1),
        from,
        to,
        delta: from - to,
      }];
    });
  if (dropped.length === 0) return;

  const droppedHtml = dropped
    .map(({ label, from, to, delta }) =>
      `<tr>
         <td style="padding:8px 12px;font-size:13px;font-weight:500">${label}</td>
         <td style="padding:8px 12px;font-size:13px;text-align:center">${from}</td>
         <td style="padding:8px 12px;font-size:13px;text-align:center;color:#dc2626;font-weight:600">${to} (−${delta})</td>
       </tr>`
    )
    .join("");

  await deliver({
    from: FROM,
    to,
    subject: `Score drop detected on ${displayUrl}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#111827">
        <div style="display:inline-block;background:#4f46e5;color:#fff;font-weight:700;font-size:13px;padding:6px 12px;border-radius:6px;margin-bottom:24px">
          AuditPulse
        </div>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 4px">⚠ Score drop detected</h1>
        <p style="color:#6b7280;margin:0 0 24px;font-size:14px">${displayUrl}</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:24px">
          <thead>
            <tr style="background:#f9fafb">
              <th style="padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600">Category</th>
              <th style="padding:10px 12px;text-align:center;font-size:12px;color:#6b7280;font-weight:600">Previous</th>
              <th style="padding:10px 12px;text-align:center;font-size:12px;color:#6b7280;font-weight:600">Current</th>
            </tr>
          </thead>
          <tbody>${droppedHtml}</tbody>
        </table>
        <a href="${reportUrl}"
           style="display:inline-block;background:#4f46e5;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none">
          View full report
        </a>
        <p style="color:#9ca3af;font-size:12px;margin:24px 0 0">
          You're receiving this because score-drop alerts are enabled on your AuditPulse Pro account.
          <a href="${APP_URL}/dashboard" style="color:#4f46e5">Open your dashboard</a>
        </p>
      </div>
    `,
  });
}
