"use server";

import { updateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import {
  firstIssue,
  saveAboutRow,
  type SaveAboutResult,
} from "@/lib/posts/save";
import { aboutInputSchema, type AboutInput } from "@/lib/posts/schema";
import { createClient } from "@/lib/supabase/server";

export type { SaveAboutResult };

/** Creates or updates the About page (the published post with slug "about"). */
export async function saveAbout(input: AboutInput): Promise<SaveAboutResult> {
  const parsed = aboutInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };

  const result = await saveAboutRow(supabase, input);
  if (result.ok) updateTag(POSTS_TAG);
  return result;
}
