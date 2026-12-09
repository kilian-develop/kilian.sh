import "server-only";
import { ABOUT_SLUG } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

export type AboutDraft = Pick<Post, "id" | "title" | "content">;

/** The About post for the admin editor (uncached, read with the admin's session). */
export async function getAboutForEdit(): Promise<AboutDraft | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("posts")
    .select("id, title, content")
    .eq("slug", ABOUT_SLUG)
    .maybeSingle();
  if (error) throw new Error(`소개 글을 불러오지 못했습니다: ${error.message}`);
  return data;
}
