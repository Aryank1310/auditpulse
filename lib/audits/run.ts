import { createClient } from "@supabase/supabase-js";
import { runBothStrategies, AuditError } from "@/lib/pagespeed/client";
import { combineResults, droppedCategories } from "@/lib/pagespeed/parser";
import { sendAuditCompleteEmail, sendScoreDropEmail } from "@/lib/email/send";

type RunOptions = {
  auditId: string;
  userId: string;
  url: string;
  // Pro users get score-drop alerts; scheduled runs also get a summary email
  isPro: boolean;
  email?: string | null;
  sendCompleteEmail?: boolean;
};

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * Runs PageSpeed for a pending audit row and records the outcome.
 * Shared by the on-demand route (in the background via waitUntil) and the
 * weekly cron. Never throws: every outcome ends as a complete or failed row.
 */
export async function runAudit(opts: RunOptions): Promise<"complete" | "failed"> {
  const service = serviceClient();

  let combined: ReturnType<typeof combineResults>;
  try {
    const results = await runBothStrategies(opts.url);
    combined = combineResults(results.mobile, results.desktop);
  } catch (err) {
    const userMessage =
      err instanceof AuditError
        ? err.userMessage
        : "Something went wrong while auditing this site. Please try again.";
    console.error(`[audit ${opts.auditId}] ${opts.url} failed:`, err);
    await service
      .from("audits")
      .update({ status: "failed", raw_response: { error: userMessage } })
      .eq("id", opts.auditId);
    return "failed";
  }

  const { error: saveError } = await service
    .from("audits")
    .update({
      status: "complete",
      scores: combined.scores,
      issues: combined.issues,
      raw_response: combined.summary,
    })
    .eq("id", opts.auditId);

  if (saveError) {
    console.error(`[audit ${opts.auditId}] save failed:`, saveError);
    await service
      .from("audits")
      .update({ status: "failed", raw_response: { error: "Couldn't save the results. Please try again." } })
      .eq("id", opts.auditId);
    return "failed";
  }

  // Email problems must never fail the audit, and one email failing must not
  // stop the other from being attempted.
  if (opts.isPro && opts.email && opts.sendCompleteEmail) {
    try {
      await sendAuditCompleteEmail(opts.email, opts.auditId, opts.url, combined.scores);
    } catch (e) {
      console.error(`[audit ${opts.auditId}] audit-complete email failed:`, e);
    }
  }

  if (opts.isPro && opts.email) {
    try {
      const { data: prev } = await service
        .from("audits")
        .select("scores")
        .eq("user_id", opts.userId)
        .eq("url", opts.url)
        .eq("status", "complete")
        .neq("id", opts.auditId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (prev?.scores && droppedCategories(prev.scores, combined.scores).length > 0) {
        await sendScoreDropEmail(opts.email, opts.auditId, opts.url, prev.scores, combined.scores);
      }
    } catch (e) {
      console.error(`[audit ${opts.auditId}] score-drop email failed:`, e);
    }
  }

  return "complete";
}
