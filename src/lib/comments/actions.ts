"use server";

import { updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { commentsTag } from "./cache-tags";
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
