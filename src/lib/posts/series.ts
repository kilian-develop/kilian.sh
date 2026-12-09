import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Post } from "@/types/database";
import { POSTS_TAG } from "./cache-tags";

export type SeriesPost = Pick<
  Post,
  "slug" | "title" | "series_order" | "published_at"
>;

/** Numbered parts first by number, then unnumbered ones by publish date. */
export function orderSeries<T extends SeriesPost>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    if (a.series_order !== null && b.series_order !== null) {
      return a.series_order - b.series_order;
    }
    if (a.series_order !== null) return -1;
    if (b.series_order !== null) return 1;
    return (a.published_at ?? "").localeCompare(b.published_at ?? "");
  });
}

/** The published posts of one series, in reading order. Cached with the posts. */
export async function getSeriesPosts(name: string): Promise<SeriesPost[]> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("posts")
    .select("slug, title, series_order, published_at")
    .eq("series", name)
    .eq("status", "published");
  if (error || !data) return [];
  return orderSeries(data);
}
