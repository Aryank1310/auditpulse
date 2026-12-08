import { cache } from "react";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { countAuditsThisMonth } from "@/lib/utils/usage";

// Per-request memoised lookups for the dashboard. The layout and the page
// render in the same request and both need the signed-in user, their profile
// and (on the free plan) this month's audit count. React's cache() makes the
// second caller reuse the first caller's in-flight promise, so each lookup
// hits Supabase once per request instead of once per component.

export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getServiceClient = cache(() =>
  createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
);

export const getProfile = cache(async (userId: string) => {
  const { data } = await getServiceClient()
    .from("profiles")
    .select("tier, billing_period_end")
    .eq("id", userId)
    .single();
  return data;
});

export const getAuditsUsedThisMonth = cache((userId: string) =>
  countAuditsThisMonth(userId)
);
