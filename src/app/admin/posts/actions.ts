"use server";

import { updateTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import { postInputSchema, type PostInput } from "@/lib/posts/schema";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export type SavePostResult =
  { ok: true; slug: string; id: string } | { ok: false; error: string };

const EXCERPT_LENGTH = 160;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

function toExcerpt(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(amp|lt|gt|quot|#39|nbsp);/g,
      (_, name: string) => ENTITIES[name],
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, EXCERPT_LENGTH);
}

function toErrorMessage(code: string | undefined): string {
  if (code === "23505") return "이미 사용 중인 주소입니다";
  if (code === "42501") return "글을 쓸 권한이 없습니다";
  return "저장하지 못했습니다. 잠시 후 다시 시도하세요";
}

/**
 * Creates a post, or updates it when `id` is given (e.g. a draft saved earlier from the same form).
 * published_at is set the first time a post is published and kept on later saves.
 */
export async function savePost(
  input: PostInput,
  id?: string,
): Promise<SavePostResult> {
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
  const row = {
    title,
    slug,
    content: content as Json,
    content_html: contentHtml,
    excerpt: toExcerpt(contentHtml),
    status,
  };
  const now = new Date().toISOString();

  const { data, error } = id
    ? await supabase
        .from("posts")
        .update(row)
        .eq("id", id)
        .select("id")
        .single()
    : await supabase
        .from("posts")
        .insert({ ...row, published_at: status === "published" ? now : null })
        .select("id")
        .single();
  if (error || !data) return { ok: false, error: toErrorMessage(error?.code) };

  if (id && status === "published") {
    // First publish of an existing draft: stamp published_at only if it was never set.
    await supabase
      .from("posts")
      .update({ published_at: now })
      .eq("id", id)
      .is("published_at", null);
  }

  updateTag(POSTS_TAG);
  return { ok: true, slug, id: data.id };
}
