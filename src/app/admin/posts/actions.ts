"use server";

import { updateTag } from "next/cache";
import { commentsTag } from "@/lib/comments/cache-tags";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import {
  deletePostRow,
  firstIssue,
  publishPostRow,
  savePostRow,
  unpublishPostRow,
  type SavePostResult,
} from "@/lib/posts/save";
import { postInputSchema, type PostInput } from "@/lib/posts/schema";
import { createClient } from "@/lib/supabase/server";

export type { SavePostResult };

/** Creates a post, or updates it when `id` is given (e.g. a draft saved earlier from the same form). */
export async function savePost(
  input: PostInput,
  id?: string,
): Promise<SavePostResult> {
  // Validate before touching Supabase (savePostRow validates again for other callers).
  const parsed = postInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };

  const result = await savePostRow(supabase, input, id);
  if (result.ok) updateTag(POSTS_TAG);
  return result;
}

type ManageResult = { ok: true } | { ok: false; error: string };

/** Publishes a draft (e.g. straight from its preview). */
export async function publishPost(id: string): Promise<ManageResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };
  const result = await publishPostRow(supabase, id);
  if (!result.ok) return result;
  updateTag(POSTS_TAG);
  return { ok: true };
}

/** Turns a published post back into a draft. */
export async function unpublishPost(id: string): Promise<ManageResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };
  const result = await unpublishPostRow(supabase, id);
  if (!result.ok) return result;
  updateTag(POSTS_TAG);
  return { ok: true };
}

/** Deletes a post and its comments; `confirmTitle` must be the post's title. */
export async function deletePost(
  id: string,
  confirmTitle: string,
): Promise<ManageResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };
  const result = await deletePostRow(supabase, id, confirmTitle);
  if (!result.ok) return result;
  updateTag(POSTS_TAG);
  updateTag(commentsTag(id));
  return { ok: true };
}
