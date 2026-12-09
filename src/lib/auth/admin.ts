export type AdminAccess = "ok" | "login" | "forbidden";

/** The subset of the Supabase client this check needs (keeps it testable). */
type AdminCheckClient = {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
  rpc: (
    fn: "is_admin",
  ) => PromiseLike<{ data: boolean | null; error: unknown }>;
};

/** Logged in is not enough: commenters log in too. Only profiles.role = 'admin' may enter. */
export async function checkAdminAccess(
  supabase: AdminCheckClient,
): Promise<AdminAccess> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "login";
  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  return !error && isAdmin === true ? "ok" : "forbidden";
}
