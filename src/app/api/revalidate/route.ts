import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

/**
 * Expires the cached post reads after the MCP server writes to Supabase directly.
 * Only an admin's access token (Authorization: Bearer …) is accepted: the token is
 * checked with is_admin() under RLS, so no extra shared secret is needed.
 */
export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  if (!/^Bearer \S+$/.test(auth)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const env = getSupabaseEnv();
  if (!env) return Response.json({ error: "not configured" }, { status: 503 });

  const supabase = createClient<Database>(env.url, env.anonKey, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("is_admin");
  if (error || data !== true) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  revalidateTag(POSTS_TAG, { expire: 0 });
  return Response.json({ revalidated: true });
}
