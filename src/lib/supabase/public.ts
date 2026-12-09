import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

/**
 * Cookie-less anon client for public, cacheable reads ("use cache" scopes cannot read cookies).
 * RLS limits it to published posts. Returns null when Supabase is not configured.
 */
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createSupabaseClient<Database>(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
