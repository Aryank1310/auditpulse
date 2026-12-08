import { createClient } from "@supabase/supabase-js";
import { PENDING_TIMEOUT_MS } from "@/lib/utils/audit";

// Free-tier usage is counted from the audits table for the current calendar
// month (UTC), so it resets on the 1st without a cron job or a counter column.
// Failed audits don't count, and neither do pending ones that timed out.
export function startOfMonthUTC(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function countableFilter() {
  const pendingSince = new Date(Date.now() - PENDING_TIMEOUT_MS).toISOString();
  return `status.eq.complete,and(status.eq.pending,created_at.gt.${pendingSince})`;
}

export async function countAuditsThisMonth(userId: string): Promise<number> {
  const { count, error } = await serviceClient()
    .from("audits")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", startOfMonthUTC())
    .or(countableFilter());
  if (error) throw new Error(`audit count: ${error.message}`);
  return count ?? 0;
}

// Closes the race where several requests pass the limit check at once:
// after inserting, the new audit is allowed only if it is among the first
// `limit` countable audits of the month.
export async function isWithinMonthlyLimit(
  userId: string,
  auditId: string,
  limit: number
): Promise<boolean> {
  const { data, error } = await serviceClient()
    .from("audits")
    .select("id")
    .eq("user_id", userId)
    .gte("created_at", startOfMonthUTC())
    .or(countableFilter())
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`audit rank: ${error.message}`);
  return (data ?? []).some((row) => row.id === auditId);
}
