import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hasProFeature } from "@/lib/utils/tier";
import { runAudit } from "@/lib/audits/run";

// Vercel Cron invokes this route with an Authorization header containing
// CRON_SECRET. Without it anyone could trigger re-audits for all Pro users.
// If the secret is unset, refuse everything rather than accepting
// "Bearer undefined" or an empty bearer token.
function verifyCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export const maxDuration = 300;

// Google throttles bursts of PageSpeed requests (each audit = 2 requests),
// so run a few at a time rather than every Pro user at once.
const CONCURRENCY = 3;
// Don't start an audit that might not finish before the function is killed
// (one audit can take ~2 minutes on a heavy site, plus retries).
const START_DEADLINE_MS = 160_000;

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

type Job = { userId: string; url: string; lastAuditedAt: string };

export async function GET(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const supabase = getServiceClient();

  // Find all active Pro users (billing_period_end in the future)
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, tier, billing_period_end")
    .eq("tier", "pro")
    .gt("billing_period_end", new Date().toISOString());

  if (error) {
    console.error("[cron] profile query failed:", error);
    return NextResponse.json({ error: "Profile query failed" }, { status: 500 });
  }

  // Each user's most recently audited URL is the one we monitor
  const jobs: Job[] = [];
  for (const profile of (profiles ?? []).filter(hasProFeature)) {
    const { data: lastAudit } = await supabase
      .from("audits")
      .select("url, created_at")
      .eq("user_id", profile.id)
      .eq("status", "complete")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastAudit?.url) {
      jobs.push({ userId: profile.id, url: lastAudit.url, lastAuditedAt: lastAudit.created_at });
    }
  }

  // Stalest first, so if we run out of time the users skipped this run are
  // the ones who were audited most recently anyway.
  jobs.sort((a, b) => a.lastAuditedAt.localeCompare(b.lastAuditedAt));

  const outcome = { complete: 0, failed: 0, skipped: 0 };
  let next = 0;

  async function worker() {
    while (next < jobs.length) {
      if (Date.now() - startedAt > START_DEADLINE_MS) return;
      const job = jobs[next++];

      const { data: audit } = await supabase
        .from("audits")
        .insert({ user_id: job.userId, url: job.url, status: "pending" })
        .select("id")
        .single();
      if (!audit) {
        outcome.failed++;
        continue;
      }

      const { data: userData } = await supabase.auth.admin.getUserById(job.userId);
      const result = await runAudit({
        auditId: audit.id,
        userId: job.userId,
        url: job.url,
        isPro: true,
        email: userData?.user?.email,
        sendCompleteEmail: true,
      });
      outcome[result]++;
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  outcome.skipped = jobs.length - outcome.complete - outcome.failed;

  if (outcome.skipped > 0) {
    console.warn(`[cron] time budget reached; ${outcome.skipped} users not re-audited this run`);
  }

  return NextResponse.json({ eligible: jobs.length, ...outcome });
}
