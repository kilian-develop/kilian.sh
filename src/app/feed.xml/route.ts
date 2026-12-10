import { getPublishedPosts } from "@/lib/posts/queries";
import { buildRss } from "@/lib/rss";
import { SITE_URL } from "@/lib/site";
import { getSiteIntro } from "@/lib/site-settings";

const FEED_SIZE = 20;

export async function GET() {
  const [result, intro] = await Promise.all([
    getPublishedPosts(),
    getSiteIntro(),
  ]);
  const posts = result.status === "ok" ? result.posts.slice(0, FEED_SIZE) : [];
  return new Response(buildRss(posts, SITE_URL, intro), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
