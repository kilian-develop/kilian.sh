"use server";

import { updateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import { toExcerpt } from "@/lib/posts/excerpt";
import { aboutInputSchema, type AboutInput } from "@/lib/posts/schema";
import { ABOUT_SLUG } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export type SaveAboutResult = { ok: true } | { ok: false; error: string };

const FAILED = "저장하지 못했습니다. 잠시 후 다시 시도하세요";

/** Creates or updates the About page (the published post with slug "about"). */
export async function saveAbout(input: AboutInput): Promise<SaveAboutResult> {
  const parsed = aboutInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "입력을 확인하세요",
    };
  }

  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };

  const { title, content, contentHtml } = parsed.data;
  const row = {
    title,
    content: content as Json,
    content_html: contentHtml,
    excerpt: toExcerpt(contentHtml),
    status: "published" as const,
  };

  const { data: existing, error: findError } = await supabase
    .from("posts")
    .select("id")
    .eq("slug", ABOUT_SLUG)
    .maybeSingle();
  if (findError) return { ok: false, error: FAILED };

  const { error } = existing
    ? await supabase.from("posts").update(row).eq("id", existing.id)
    : await supabase.from("posts").insert({
        ...row,
        slug: ABOUT_SLUG,
        tags: [],
        published_at: new Date().toISOString(),
      });
  if (error) {
    return {
      ok: false,
      error: error.code === "42501" ? "글을 쓸 권한이 없습니다" : FAILED,
    };
  }

  updateTag(POSTS_TAG);
  return { ok: true };
}
