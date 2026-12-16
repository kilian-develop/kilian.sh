import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { getSiteIntro } from "@/lib/site-settings";
import { notFound } from "next/navigation";
import { PostIndex } from "@/components/post/post-index";
import { decodeParam } from "@/lib/decode-param";
import { getPublishedPosts } from "@/lib/posts/queries";
import { countTags, topicHref } from "@/lib/posts/tags";

// Unknown tags render fully before responding, so notFound() yields a real 404 status.
export const ensureStatic = "navigation";

// The whole page depends on the URL param, so there is no shared App Shell to show
// before it renders. Every topic page is prerendered, so a blocking navigation is
// served from the static cache; a Suspense fallback would only flash a skeleton.
export const instant = false;

/** Must return at least one param with Cache Components; "_" is never a stored tag and 404s. */
export async function generateStaticParams() {
  const result = await getPublishedPosts();
  const tags = result.status === "ok" ? countTags(result.posts) : [];
  return tags.length ? tags.map(({ tag }) => ({ tag })) : [{ tag: "_" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/topics/[tag]">): Promise<Metadata> {
  const tag = decodeParam((await params).tag);
  return pageMetadata(topicHref(tag), { title: tag });
}

export default async function TopicPage({
  params,
}: Pick<PageProps<"/topics/[tag]">, "params">) {
  const tag = decodeParam((await params).tag);
  const result = await getPublishedPosts();
  if (
    result.status === "ok" &&
    !result.posts.some((post) => post.tags.includes(tag))
  )
    notFound();
  return (
    <PostIndex result={result} activeTag={tag} intro={await getSiteIntro()} />
  );
}
