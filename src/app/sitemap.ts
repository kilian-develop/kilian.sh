import type { MetadataRoute } from "next";
import { getAboutPost, getPublishedPosts } from "@/lib/posts/queries";
import { countTags, topicHref } from "@/lib/posts/tags";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [result, about] = await Promise.all([
    getPublishedPosts(),
    getAboutPost(),
  ]);
  const posts = result.status === "ok" ? result.posts : [];

  return [
    { url: `${SITE_URL}/` },
    { url: `${SITE_URL}/archive` },
    { url: `${SITE_URL}/privacy` },
    ...(about
      ? [{ url: `${SITE_URL}/about`, lastModified: about.updated_at }]
      : []),
    ...posts.map((post) => ({
      url: `${SITE_URL}/posts/${encodeURIComponent(post.slug)}`,
      lastModified: post.updated_at,
    })),
    ...countTags(posts).map(({ tag }) => ({
      url: `${SITE_URL}${topicHref(tag)}`,
    })),
  ];
}
