"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CommentViewer } from "./comment-list";

/**
 * Who is reading, decided in the browser so the post page itself stays static.
 * The server actions check the session again; this only picks which controls to show.
 */
export function useCommentViewer(): CommentViewer {
  const [viewer, setViewer] = useState<CommentViewer>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const user = supabase ? (await supabase.auth.getUser()).data.user : null;
      if (!supabase || !user) {
        if (!cancelled) setViewer({ status: "guest" });
        return;
      }
      const { data: isAdmin } = await supabase.rpc("is_admin");
      if (!cancelled) {
        setViewer({ status: "user", id: user.id, isAdmin: isAdmin === true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return viewer;
}
