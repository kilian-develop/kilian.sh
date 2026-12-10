import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Post } from "@/types/database";
import { ABOUT_SLUG } from "@/lib/site";
import { POSTS_TAG } from "./cache-tags";
import { buildSearchFilter } from "./search";

export type PostSummary = Pick<
  Post,
  "slug" | "title" | "excerpt" | "published_at" | "updated_at" | "tags"
>;

const SUMMARY_COLUMNS = "slug, title, excerpt, published_at, updated_at, tags";

/** A published post as readers see it: the editor's document JSON stays out of the cache. */
export type PublicPost = Omit<Post, "content">;

const PUBLIC_POST_COLUMNS =
  "id, slug, title, content_html, excerpt, cover_image, status, published_at, tags, series, series_order, created_at, updated_at";

export type PostsResult =
  | { status: "ok"; posts: PostSummary[] }
  | { status: "unconfigured" }
  | { status: "error" };

/**
 * Published posts (About page excluded), newest first. Never throws: a failure (unreachable project,
 * migration not applied yet) must not break the build or the home page.
 */
export async function getPublishedPosts(): Promise<PostsResult> {
  "use cache";
  cacheTag(POSTS_TAG);

  const supabase = createPublicClient();
  if (!supabase) {
    cacheLife("hours");
    return { status: "unconfigured" };
  }
  const { data, error } = await supabase
    .from("posts")
    .select(SUMMARY_COLUMNS)
    .eq("status", "published")
    .neq("slug", ABOUT_SLUG)
    .order("published_at", { ascending: false });
  if (error) {
    console.error("글 목록을 불러오지 못했습니다:", error.message);
    cacheLife("minutes"); // retry soon instead of serving the error for hours
    return { status: "error" };
  }
  cacheLife("hours");
  return { status: "ok", posts: data };
}

/** A published post by slug. null when missing, when Supabase is not configured, or for the About page. */
export async function getPublishedPost(
  slug: string,
): Promise<PublicPost | null> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  if (slug === ABOUT_SLUG) return null;
  return readPublished(slug);
}

/** The published About page, or null when it has not been written yet. */
export async function getAboutPost(): Promise<PublicPost | null> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  return readPublished(ABOUT_SLUG);
}

async function readPublished(slug: string): Promise<PublicPost | null> {
  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("posts")
    .select(PUBLIC_POST_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`글을 불러오지 못했습니다: ${error.message}`);
  return data;
}

/** Published posts whose title or excerpt contains `q` (case-insensitive), newest first. */
export async function searchPosts(q: string): Promise<PostsResult> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("minutes");

  if (!q.trim()) return { status: "ok", posts: [] };
  const supabase = createPublicClient();
  if (!supabase) return { status: "unconfigured" };
  const { data, error } = await supabase
    .from("posts")
    .select(SUMMARY_COLUMNS)
    .eq("status", "published")
    .neq("slug", ABOUT_SLUG)
    .or(buildSearchFilter(q))
    .order("published_at", { ascending: false });
  if (error) {
    console.error("글을 검색하지 못했습니다:", error.message);
    return { status: "error" };
  }
  return { status: "ok", posts: data };
}
