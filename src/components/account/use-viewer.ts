"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Viewer =
  | { status: "loading" }
  | { status: "guest" }
  | {
      status: "user";
      id: string;
      isAdmin: boolean;
      name: string;
      avatarUrl: string | null;
    };

/**
 * Who is reading, decided in the browser so pages stay static. It only picks which
 * controls to show: server actions and RLS check the session again.
 * Re-checked on every navigation (the session cookie, no network) so a login or logout
 * done through a server redirect shows up; the profile is fetched only when the user changes.
 */
export function useViewer(): Viewer {
  const pathname = usePathname();
  const [viewer, setViewer] = useState<Viewer>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const user = supabase
        ? (await supabase.auth.getSession()).data.session?.user
        : null;
      if (!supabase || !user) {
        if (!cancelled) setViewer({ status: "guest" });
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_url, role")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      setViewer({
        status: "user",
        id: user.id,
        isAdmin: profile?.role === "admin",
        name: profile?.display_name || "사용자",
        avatarUrl: profile?.avatar_url ?? null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return viewer;
}
