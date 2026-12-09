import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Google sign-in lands: trades the one-time code for a session cookie, then
 * returns to `next`, or to the dashboard for admins and home for everyone else.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const go = (path: string) => NextResponse.redirect(new URL(path, origin));

  const code = searchParams.get("code");
  if (!code) return go("/login?error=google");

  const supabase = await createClient();
  if (!supabase) return go("/login");

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return go("/login?error=google");

  const next = searchParams.get("next");
  if (next) return go(safeRedirectPath(next));

  const { data: isAdmin } = await supabase.rpc("is_admin");
  return go(isAdmin === true ? "/admin" : "/");
}
