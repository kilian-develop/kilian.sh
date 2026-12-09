import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { checkAdminAccess } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

/** Second auth check behind the proxy: the proxy only knows "logged in", this checks the admin role. */
export async function AdminGate({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const access = await checkAdminAccess(supabase);
  if (access === "login") redirect("/login");
  if (access === "forbidden") notFound();
  return children;
}
