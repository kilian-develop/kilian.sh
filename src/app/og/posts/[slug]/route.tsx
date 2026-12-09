import { decodeParam } from "@/lib/decode-param";
import { formatDotDate } from "@/lib/format-date";
import { getPublishedPost } from "@/lib/posts/queries";
import { ogCard } from "@/lib/seo/og-card";
import { SITE_INTRO, SITE_NAME } from "@/lib/site";

/**
 * Open Graph card for a post, at a fixed path (/og/posts/<slug>) so metadata and
 * JSON-LD can point at it. A colocated opengraph-image file gets a hashed route and
 * is dropped once a page sets its own openGraph.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const post = await getPublishedPost(decodeParam((await params).slug));
  if (!post) return ogCard({ title: SITE_NAME, meta: SITE_INTRO });
  const meta = [
    post.published_at ? formatDotDate(post.published_at) : null,
    post.tags.join(" · ") || null,
  ]
    .filter(Boolean)
    .join("  —  ");
  return ogCard({ title: post.title, meta });
}
