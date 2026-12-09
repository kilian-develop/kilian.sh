import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Post } from "@/types/database";
import { POSTS_TAG } from "./cache-tags";

export type PostSummary = Pick<
  Post,
  "slug" | "title" | "excerpt" | "published_at"
>;

/** Published posts, newest first. null when Supabase is not configured. */
export async function getPublishedPosts(): Promise<PostSummary[] | null> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("posts")
    .select("slug, title, excerpt, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) throw new Error(`글 목록을 불러오지 못했습니다: ${error.message}`);
  return data;
}

/** A published post by slug. null when missing or when Supabase is not configured. */
export async function getPublishedPost(slug: string): Promise<Post | null> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`글을 불러오지 못했습니다: ${error.message}`);
  return data;
}
