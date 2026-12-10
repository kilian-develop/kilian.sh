import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Comment, Post, Profile } from "@/types/database";

export type AdminComment = {
  id: string;
  postId: string;
  postTitle: string;
  /** null when the post is gone. */
  postSlug: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  isReply: boolean;
};

type Row = Pick<
  Comment,
  "id" | "post_id" | "user_id" | "parent_id" | "body" | "created_at"
>;

export function toAdminComments(
  comments: Row[],
  posts: Pick<Post, "id" | "title" | "slug">[],
  profiles: Pick<Profile, "id" | "display_name">[],
): AdminComment[] {
  const postById = new Map(posts.map((p) => [p.id, p]));
  const nameById = new Map(profiles.map((p) => [p.id, p.display_name]));
  return comments.map((c) => {
    const post = postById.get(c.post_id);
    return {
      id: c.id,
      postId: c.post_id,
      postTitle: post?.title ?? "(지워진 글)",
      postSlug: post?.slug ?? null,
      authorName: nameById.get(c.user_id) || "이름 없음",
      body: c.body,
      createdAt: c.created_at,
      isReply: c.parent_id !== null,
    };
  });
}

const LIMIT = 100;

/** The newest comments across all posts, for the admin's moderation list. */
export async function getRecentComments(): Promise<AdminComment[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data: comments } = await supabase
    .from("comments")
    .select("id, post_id, user_id, parent_id, body, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (!comments?.length) return [];

  const [{ data: posts }, { data: profiles }] = await Promise.all([
    supabase
      .from("posts")
      .select("id, title, slug")
      .in("id", [...new Set(comments.map((c) => c.post_id))]),
    supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", [...new Set(comments.map((c) => c.user_id))]),
  ]);
  return toAdminComments(comments, posts ?? [], profiles ?? []);
}
