"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { appUrl, safeRedirectPath } from "@/lib/utils/url";
import { MIN_PASSWORD_LENGTH } from "@/lib/utils/auth";

type Result = { error?: string; message?: string } | undefined;

function readCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  return { email, password };
}

export async function signUp(formData: FormData): Promise<Result> {
  const { email, password } = readCredentials(formData);
  const next = safeRedirectPath(formData.get("next"));

  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  // With "Confirm email" on, Supabase returns no session. It also returns
  // a user with no identities when the email is already registered (so it
  // doesn't leak which emails exist) — show the same message either way.
  if (!data.session) {
    return {
      message: `Check ${email} for a confirmation link to finish creating your account.`,
    };
  }

  revalidatePath("/", "layout");
  redirect(next);
}

export async function signIn(formData: FormData): Promise<Result> {
  const { email, password } = readCredentials(formData);
  const next = safeRedirectPath(formData.get("redirectTo"));

  if (!email || !password) return { error: "Email and password are required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Please confirm your email first — check your inbox for the link." };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
