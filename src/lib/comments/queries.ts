import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { commentsTag } from "./cache-tags";
import { buildThread, type CommentThread } from "./thread";

const EMPTY: CommentThread = { comments: [], count: 0 };

/**
 * A post's comments, read anonymously and cached like the post itself so the page stays
 * static; addComment/deleteComment expire the tag. Who is looking is decided in the browser.
 * Never throws: a failed read (migration not applied yet) must not break the post.
 */
export async function getCommentThread(postId: string): Promise<CommentThread> {
  "use cache";
  cacheTag(commentsTag(postId));

  const supabase = createPublicClient();
  if (!supabase) return EMPTY;

  const { data: rows, error } = await supabase
    .from("comments")
    .select("id, user_id, parent_id, body, deleted_at, edited_at, created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error || !rows) {
    // Retry soon rather than pinning an empty list (e.g. deployed before the migration ran).
    cacheLife("minutes");
    console.error(`댓글을 불러오지 못했습니다: ${error?.message}`);
    return EMPTY;
  }

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, role")
        .in("id", userIds)
    : { data: [] };

  return buildThread(rows, profiles ?? []);
}
