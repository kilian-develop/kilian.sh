"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeRedirectPath } from "@/lib/auth/guard";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

/**
 * Starts Google sign-in. Google returns to /auth/callback on the site the request came
 * from (so localhost works too); that URL must be in Supabase's redirect allow list.
 */
export async function signInWithGoogle(
  next: string | null,
): Promise<{ error: string }> {
  const supabase = await createClient();
  if (!supabase) return { error: "Supabase 설정이 필요합니다" };

  const origin = (await headers()).get("origin") || SITE_URL;
  const callback = new URL("/auth/callback", origin);
  if (next && safeRedirectPath(next) === next) {
    callback.searchParams.set("next", next);
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) return { error: "구글 로그인을 시작하지 못했습니다" };
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  redirect("/");
}
