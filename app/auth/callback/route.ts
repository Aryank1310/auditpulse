import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils/url";

// Landing point for links in Supabase auth emails (signup confirmation,
// magic links). Supports both the PKCE `code` flow and `token_hash` links.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeRedirectPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();

  let error: { message: string } | null = null;
  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  } else {
    error = { message: "Missing confirmation code" };
  }

  if (error) {
    const url = new URL("/login", origin);
    url.searchParams.set("error", "link_invalid");
    return NextResponse.redirect(url);
  }

  return NextResponse.redirect(new URL(next, origin));
}
