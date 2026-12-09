"use server";

import { updateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import { postInputSchema, type PostInput } from "@/lib/posts/schema";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export type SavePostResult =
  { ok: true; slug: string } | { ok: false; error: string };

const EXCERPT_LENGTH = 160;

function toExcerpt(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, EXCERPT_LENGTH);
}

export async function savePost(input: PostInput): Promise<SavePostResult> {
  const parsed = postInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "입력을 확인하세요",
    };
  }

  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };

  const { title, slug, content, contentHtml, status } = parsed.data;
  const { error } = await supabase.from("posts").insert({
    title,
    slug,
    content: content as Json,
    content_html: contentHtml,
    excerpt: toExcerpt(contentHtml),
    status,
    published_at: status === "published" ? new Date().toISOString() : null,
  });

  if (error) {
    if (error.code === "23505")
      return { ok: false, error: "이미 사용 중인 주소입니다" };
    if (error.code === "42501")
      return { ok: false, error: "글을 쓸 권한이 없습니다" };
    return { ok: false, error: "저장하지 못했습니다. 잠시 후 다시 시도하세요" };
  }

  updateTag(POSTS_TAG);
  return { ok: true, slug };
}
