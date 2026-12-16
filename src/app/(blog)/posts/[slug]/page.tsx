import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { blogPostingJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata, postOgImagePath } from "@/lib/seo/page-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentsSection } from "@/components/comments/comments-section";
import { PostBody } from "@/components/post/post-body";
import { PostHeader } from "@/components/post/post-header";
import { SeriesNav } from "@/components/post/series-nav";
import { decodeParam } from "@/lib/decode-param";
import { findNeighbors } from "@/lib/posts/neighbors";
import {
  getPublishedPost,
  getPublishedPosts,
  type PostSummary,
} from "@/lib/posts/queries";

// Unknown slugs render fully before responding, so notFound() yields a real 404 status.
export const ensureStatic = "navigation";

// The whole page depends on the URL param, so there is no shared App Shell to show
// before it renders. Every post page is prerendered, so a blocking navigation is
// served from the static cache; a Suspense fallback would only flash a skeleton.
export const instant = false;

/** Must return at least one param with Cache Components; "_" is never a valid slug and 404s. */
export async function generateStaticParams() {
  const result = await getPublishedPosts();
  const slugs = result.status === "ok" ? result.posts.map((p) => p.slug) : [];
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "_" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/posts/[slug]">): Promise<Metadata> {
  const post = await getPublishedPost(decodeParam((await params).slug));
  if (!post) return {};
  return pageMetadata(`/posts/${encodeURIComponent(post.slug)}`, {
    title: post.title,
    description: post.excerpt ?? undefined,
    openGraph: {
      type: "article",
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
      tags: post.tags,
      images: [postOgImagePath(post.slug)],
    },
  });
}

function NeighborLink({
  label,
  post,
  align,
}: {
  label: string;
  post: PostSummary;
  align: "left" | "right";
}) {
  return (
    <span
      className={`flex flex-col gap-0.5 ${align === "right" ? "ml-auto text-right" : ""}`}
    >
      <span className="text-ink-3 font-sans text-xs">{label}</span>
      <Link href={`/posts/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
    </span>
  );
}

export default async function PostPage({
  params,
}: Pick<PageProps<"/posts/[slug]">, "params">) {
  const slug = decodeParam((await params).slug);
  const [post, list] = await Promise.all([
    getPublishedPost(slug),
    getPublishedPosts(),
  ]);
  if (!post) notFound();

  const { tag, older, newer } =
    list.status === "ok"
      ? findNeighbors(list.posts, post)
      : { tag: null, older: null, newer: null };
  const prefix = tag ? `${tag}의 ` : "";

  return (
    <article>
      <JsonLd data={blogPostingJsonLd(post)} />
      <PostHeader post={post} />
      {post.series && <SeriesNav name={post.series} current={post.slug} />}

      <PostBody toc html={post.content_html} />

      {(older || newer) && (
        <nav
          aria-label="이전 글과 다음 글"
          className="border-rule max-w-measure mt-16 flex justify-between gap-6 border-t pt-5 text-base leading-relaxed"
        >
          {older && (
            <NeighborLink
              label={`${prefix}이전 글`}
              post={older}
              align="left"
            />
          )}
          {newer && (
            <NeighborLink
              label={`${prefix}다음 글`}
              post={newer}
              align="right"
            />
          )}
        </nav>
      )}

      <CommentsSection postId={post.id} slug={post.slug} />
    </article>
  );
}
