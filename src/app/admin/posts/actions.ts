"use server";

import { updateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import { firstIssue, savePostRow, type SavePostResult } from "@/lib/posts/save";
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
