"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { commentsTag } from "./cache-tags";
import { commentNotifyConfig, notifyNewComment } from "./notify";
import { commentBodySchema } from "./schema";

type ActionResult = { error?: string };

/** Errors the database raises on purpose carry a message meant for the reader. */
const READABLE_CODES = new Set(["23514", "42501"]);

export async function addComment(input: {
  postId: string;
  parentId: string | null;
  body: string;
}): Promise<ActionResult> {
  const body = commentBodySchema.safeParse(input.body);
  if (!body.success) return { error: body.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "댓글을 저장하지 못했습니다" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인한 뒤 댓글을 쓸 수 있습니다" };

  const { error } = await supabase.from("comments").insert({
    post_id: input.postId,
    parent_id: input.parentId,
    body: body.data,
  });
  if (error) {
    return {
      error:
        error.code === "23514" ? error.message : "댓글을 저장하지 못했습니다",
    };
  }
  updateTag(commentsTag(input.postId));

  // Tell the owner about readers' comments, after the response so the reader never waits.
  const config = commentNotifyConfig();
  if (config) {
    const [{ data: post }, { data: author }] = await Promise.all([
      supabase
        .from("posts")
        .select("title, slug")
        .eq("id", input.postId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("display_name, role")
        .eq("id", user.id)
        .maybeSingle(),
    ]);
    if (post && author?.role !== "admin") {
      const notice = {
        postTitle: post.title,
        postUrl: `${SITE_URL}/posts/${encodeURIComponent(post.slug)}#comments`,
        authorName: author?.display_name || "독자",
        body: body.data,
        isReply: input.parentId !== null,
      };
      after(() => notifyNewComment(notice, config));
    }
  }
  return {};
}

export async function deleteComment({
  commentId,
  postId,
}: {
  commentId: string;
  postId: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { error: "댓글을 지우지 못했습니다" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { error } = await supabase.rpc("delete_comment", {
    comment_id: commentId,
  });
  if (error) {
    return {
      error: READABLE_CODES.has(error.code ?? "")
        ? error.message
        : "댓글을 지우지 못했습니다",
    };
  }
  updateTag(commentsTag(postId));
  return {};
}

/** Changes the text of the reader's own comment; the database refuses anyone else's. */
export async function editComment(input: {
  commentId: string;
  postId: string;
  body: string;
}): Promise<ActionResult> {
  const body = commentBodySchema.safeParse(input.body);
  if (!body.success) return { error: body.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "댓글을 고치지 못했습니다" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data, error } = await supabase
    .from("comments")
    .update({ body: body.data })
    .eq("id", input.commentId)
    .select("id");
  if (error) {
    return {
      error:
        error.code === "23514" ? error.message : "댓글을 고치지 못했습니다",
    };
  }
  // RLS hides rows the reader may not change: nothing updated means not theirs (or deleted).
  if (!data?.length) return { error: "이 댓글은 고칠 수 없습니다" };
  updateTag(commentsTag(input.postId));
  return {};
}
