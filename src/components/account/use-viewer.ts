"use client";

import { useEffect, useState } from "react";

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
 * Re-checked (session cookie, no network) whenever `recheckKey` changes: the header passes
 * its path so a login done through a server redirect shows up. The hook never reads the URL
 * itself, because that would force every page using it behind <Suspense>.
 */
export function useViewer(recheckKey = ""): Viewer {
  const [viewer, setViewer] = useState<Viewer>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Loaded on demand: most readers never sign in, so the client stays out of the first load.
      const { createClient } = await import("@/lib/supabase/client");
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
  }, [recheckKey]);

  return viewer;
}
