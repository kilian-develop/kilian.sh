import { getPublishedPosts } from "@/lib/posts/queries";
import { buildRss } from "@/lib/rss";
import { SITE_URL } from "@/lib/site";

const FEED_SIZE = 20;

export async function GET() {
  const result = await getPublishedPosts();
  const posts = result.status === "ok" ? result.posts.slice(0, FEED_SIZE) : [];
  return new Response(buildRss(posts, SITE_URL), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
