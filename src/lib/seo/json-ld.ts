import { SITE_NAME, SITE_URL } from "@/lib/site";
import { postOgImagePath } from "./page-metadata";
import type { Post } from "@/types/database";

/** JSON for a <script> body: `<` is escaped so a value cannot close the tag. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function blogPostingJsonLd(
  post: Pick<Post, "slug" | "title" | "published_at" | "updated_at" | "tags">,
) {
  const url = `${SITE_URL}/posts/${encodeURIComponent(post.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    author: { "@type": "Person", name: SITE_NAME },
    keywords: post.tags.join(", "),
    url,
    mainEntityOfPage: url,
    image: `${SITE_URL}${postOgImagePath(post.slug)}`,
  };
}
