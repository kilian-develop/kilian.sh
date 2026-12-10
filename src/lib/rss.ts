import { SITE_NAME } from "./site";

export type RssPost = {
  slug: string;
  title: string;
  excerpt: string | null;
  published_at: string | null;
};

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);
}

/** RSS 2.0 document for the given posts (newest first). */
export function buildRss(
  posts: RssPost[],
  siteUrl: string,
  intro: string,
): string {
  const items = posts.map((post) => {
    const link = `${siteUrl}/posts/${encodeURIComponent(post.slug)}`;
    return [
      "<item>",
      `<title>${escapeXml(post.title)}</title>`,
      `<link>${escapeXml(link)}</link>`,
      `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
      post.published_at
        ? `<pubDate>${new Date(post.published_at).toUTCString()}</pubDate>`
        : "",
      post.excerpt
        ? `<description>${escapeXml(post.excerpt)}</description>`
        : "",
      "</item>",
    ].join("");
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    "<channel>",
    `<title>${escapeXml(SITE_NAME)}</title>`,
    `<link>${escapeXml(siteUrl)}</link>`,
    `<description>${escapeXml(intro)}</description>`,
    "<language>ko</language>",
    ...items,
    "</channel>",
    "</rss>",
  ].join("\n");
}
