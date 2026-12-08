import type { Database } from "@/lib/supabase/types";

type Profile = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "tier" | "billing_period_end"
>;

export const FREE_AUDIT_LIMIT = 5;

export function canRunAudit(
  profile: Profile,
  auditsThisMonth: number
): {
  allowed: boolean;
  reason?: string;
} {
  // Lapsed Pro users fall back to free limits rather than being locked out
  if (hasProFeature(profile)) {
    return { allowed: true };
  }

  if (auditsThisMonth >= FREE_AUDIT_LIMIT) {
    return {
      allowed: false,
      reason: `Free plan limit reached (${FREE_AUDIT_LIMIT}/month). Upgrade to Pro for unlimited audits.`,
    };
  }

  return { allowed: true };
}

export function hasProFeature(profile: Profile): boolean {
  if (profile.tier !== "pro") return false;
  if (!profile.billing_period_end) return false;
  return new Date(profile.billing_period_end) >= new Date();
}
