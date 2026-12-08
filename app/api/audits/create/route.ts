import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canRunAudit, hasProFeature, FREE_AUDIT_LIMIT } from "@/lib/utils/tier";
import { countAuditsThisMonth, isWithinMonthlyLimit } from "@/lib/utils/usage";
import { normalizeAuditUrl } from "@/lib/utils/audit";
import { runAudit } from "@/lib/audits/run";
import { waitUntil } from "@vercel/functions";
import { createClient as createServiceClient } from "@supabase/supabase-js";

// The audit itself runs after the response is sent (waitUntil), so heavy
// sites that take 1–2 minutes in Lighthouse still finish. 300s is the Vercel
// Hobby maximum with Fluid compute (the default for new projects).
export const maxDuration = 300;

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Parse and validate input
  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body?.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  const checked = normalizeAuditUrl(body.url);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.error }, { status: 400 });
  }
  const url = checked.url;

  // Fetch profile using service client (bypasses RLS — safe in server route)
  const service = getServiceClient();
  const { data: profile } = await service
    .from("profiles")
    .select("tier, billing_period_end")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const isPro = hasProFeature(profile);
  const gate = canRunAudit(profile, isPro ? 0 : await countAuditsThisMonth(user.id));
  if (!gate.allowed) {
    return NextResponse.json({ error: gate.reason }, { status: 403 });
  }

  // Create a pending audit row immediately so it counts toward this month's
  // usage while PageSpeed runs (failed audits are refunded automatically).
  const { data: audit, error: insertError } = await service
    .from("audits")
    .insert({
      user_id: user.id,
      url,
      status: "pending",
    })
    .select("id")
    .single();

  if (insertError || !audit) {
    return NextResponse.json({ error: "Failed to create audit" }, { status: 500 });
  }

  // Parallel requests can all pass the check above; keep only the ones that
  // fit within the limit.
  if (!isPro && !(await isWithinMonthlyLimit(user.id, audit.id, FREE_AUDIT_LIMIT))) {
    await service.from("audits").delete().eq("id", audit.id);
    return NextResponse.json(
      { error: canRunAudit(profile, FREE_AUDIT_LIMIT).reason },
      { status: 403 }
    );
  }

  // Respond immediately; the report page polls until the row completes.
  waitUntil(
    runAudit({
      auditId: audit.id,
      userId: user.id,
      url,
      isPro,
      email: user.email,
    })
  );

  return NextResponse.json({ auditId: audit.id }, { status: 202 });
}
