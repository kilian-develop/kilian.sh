import type { SupabaseClient } from "@supabase/supabase-js";
import { toExcerpt } from "@/lib/posts/excerpt";
import { addImageSizes } from "@/lib/posts/image-size";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  aboutInputSchema,
  postInputSchema,
  type AboutInput,
  type PostInput,
} from "@/lib/posts/schema";
import { canonicalizeTags } from "@/lib/posts/tags";
import { ABOUT_SLUG } from "@/lib/site";
import type { JSONContent } from "@tiptap/core";
import type { Database, Json } from "@/types/database";

/**
 * Saving rules shared by the admin Server Actions and the MCP server. No Next.js
 * imports here: callers pass a Supabase client signed in as the admin, and refresh
 * the cache themselves.
 */
export type BlogClient = SupabaseClient<Database>;

export type SavePostResult =
  { ok: true; slug: string; id: string } | { ok: false; error: string };
export type SaveAboutResult = { ok: true } | { ok: false; error: string };

const FAILED = "저장하지 못했습니다. 잠시 후 다시 시도하세요";

function toErrorMessage(code: string | undefined): string {
  if (code === "23505") return "이미 사용 중인 주소입니다";
  if (code === "42501") return "글을 쓸 권한이 없습니다";
  return FAILED;
}

/** Adds width/height to images in the project's own storage (see addImageSizes). */
async function sizedBody(content: unknown, contentHtml: string) {
  const env = getSupabaseEnv();
  if (!env || !/<img\b/.test(contentHtml)) {
    return { content: content as Json, contentHtml };
  }
  const { html, json } = await addImageSizes(
    { html: contentHtml, json: content as JSONContent },
    { storageOrigin: new URL(env.url).origin },
  );
  return { content: json as Json, contentHtml: html };
}

export function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "입력을 확인하세요";
}

/**
 * Creates a post, or updates it when `id` is given.
 * published_at is set the first time a post is published and kept on later saves.
 */
export async function savePostRow(
  supabase: BlogClient,
  input: PostInput,
  id?: string,
): Promise<SavePostResult> {
  const parsed = postInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const { title, slug, status } = parsed.data;
  const { content, contentHtml } = await sizedBody(
    parsed.data.content,
    parsed.data.contentHtml,
  );
  // Reuse the spelling other posts already use, so one topic has one spelling.
  const { data: tagRows } = await supabase.from("posts").select("tags");
  const tags = canonicalizeTags(
    parsed.data.tags,
    (tagRows ?? []).flatMap((r) => r.tags),
  );
  const row = {
    tags,
    title,
    slug,
    content: content as Json,
    content_html: contentHtml,
    excerpt: toExcerpt(contentHtml),
    status,
    // Left out by the caller: keep what the post has.
    ...(parsed.data.series !== undefined && { series: parsed.data.series }),
    ...(parsed.data.seriesOrder !== undefined && {
      series_order: parsed.data.seriesOrder,
    }),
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

  return { ok: true, slug, id: data.id };
}

/** Publishes an existing post; published_at is stamped only if it was never set. */
export async function publishPostRow(
  supabase: BlogClient,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("posts")
    .update({ status: "published" })
    .eq("id", id);
  if (error) return { ok: false, error: toErrorMessage(error.code) };
  await supabase
    .from("posts")
    .update({ published_at: new Date().toISOString() })
    .eq("id", id)
    .is("published_at", null);
  return { ok: true };
}

type SimpleResult = { ok: true } | { ok: false; error: string };

/** Turns a post back into a draft (hidden from readers); published_at is kept for a later republish. */
export async function unpublishPostRow(
  supabase: BlogClient,
  id: string,
): Promise<SimpleResult> {
  const { data, error } = await supabase
    .from("posts")
    .update({ status: "draft" })
    .eq("id", id)
    .neq("slug", ABOUT_SLUG)
    .select("id");
  if (error) return { ok: false, error: toErrorMessage(error.code) };
  if (!data?.length) {
    return { ok: false, error: "소개 페이지는 비공개로 바꿀 수 없습니다" };
  }
  return { ok: true };
}

/**
 * Deletes a post for good (its comments go with it). The caller must type the post's
 * title, so a stray click cannot delete it.
 */
export async function deletePostRow(
  supabase: BlogClient,
  id: string,
  confirmTitle: string,
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const { data: post, error: findError } = await supabase
    .from("posts")
    .select("slug, title")
    .eq("id", id)
    .maybeSingle();
  if (findError) return { ok: false, error: FAILED };
  if (!post) return { ok: false, error: "글을 찾지 못했습니다" };
  if (post.slug === ABOUT_SLUG) {
    return { ok: false, error: "소개 페이지는 지울 수 없습니다" };
  }
  if (confirmTitle.trim() !== post.title.trim()) {
    return { ok: false, error: "제목이 일치하지 않습니다" };
  }
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) return { ok: false, error: toErrorMessage(error.code) };
  return { ok: true, slug: post.slug };
}

/** Creates or updates the About page (the published post with slug "about"). */
export async function saveAboutRow(
  supabase: BlogClient,
  input: AboutInput,
): Promise<SaveAboutResult> {
  const parsed = aboutInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const { title } = parsed.data;
  const { content, contentHtml } = await sizedBody(
    parsed.data.content,
    parsed.data.contentHtml,
  );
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
  return { ok: true };
}
