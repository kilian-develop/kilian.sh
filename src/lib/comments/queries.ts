import "server-only";
import { createClient } from "@/lib/supabase/server";
import { buildThread, type CommentThread } from "./thread";

export type CommentViewer = { id: string; isAdmin: boolean };
export type CommentThreadResult = CommentThread & {
  viewer: CommentViewer | null;
};

/**
 * A post's comments for this request, read with the visitor's session (never cached:
 * it changes with every comment and tells who may reply or delete).
 */
export async function getCommentThread(
  postId: string,
): Promise<CommentThreadResult> {
  const supabase = await createClient();
  if (!supabase) return { comments: [], count: 0, viewer: null };

  const [{ data: rows, error }, { data: auth }] = await Promise.all([
    supabase
      .from("comments")
      .select("id, user_id, parent_id, body, deleted_at, created_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: true }),
    supabase.auth.getUser(),
  ]);
  if (error) throw new Error(`댓글을 불러오지 못했습니다: ${error.message}`);

  const userIds = [...new Set((rows ?? []).map((r) => r.user_id))];
  const [{ data: profiles }, isAdmin] = await Promise.all([
    userIds.length
      ? supabase
          .from("profiles")
          .select("id, display_name, avatar_url, role")
          .in("id", userIds)
      : Promise.resolve({ data: [] }),
    auth.user
      ? supabase.rpc("is_admin").then(({ data }) => data === true)
      : Promise.resolve(false),
  ]);

  return {
    ...buildThread(rows ?? [], profiles ?? []),
    viewer: auth.user ? { id: auth.user.id, isAdmin } : null,
  };
}
