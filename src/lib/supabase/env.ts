export type SupabaseEnv = { url: string; anonKey: string };

/** Returns null when Supabase is not configured yet, so the app can run without keys. */
export function getSupabaseEnv(): SupabaseEnv | null {
  // Referenced literally so Next.js can inline them into client bundles.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
