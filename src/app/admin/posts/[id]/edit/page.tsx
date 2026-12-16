import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import { getPostForEdit } from "@/lib/posts/preview";
import { PostForm } from "../../new/post-form";
import { PostDangerZone } from "../../post-danger-zone";

// Admin pages read the signed-in admin's data for every request, so there is nothing
// to prefetch ahead of a click; navigations wait for the page instead of a skeleton.
export const instant = false;

export const metadata: Metadata = { title: "글 수정" };

export default async function EditPostPage({
  params,
}: Pick<PageProps<"/admin/posts/[id]/edit">, "params">) {
  const post = await getPostForEdit((await params).id);
  if (!post) notFound();

  const published = post.status === "published";
  const readHref = published
    ? `/posts/${encodeURIComponent(post.slug)}`
    : `/preview/${encodeURIComponent(post.slug)}`;

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-serif text-2xl font-bold">글 수정</h1>
        <span className="text-ink-3 text-sm">
          {published ? "공개 중" : "초안"}
        </span>
        <Link href={readHref} className="ml-auto text-sm">
          {published ? "글 보기" : "미리보기"}
        </Link>
      </div>
      <PostForm
        initial={{
          id: post.id,
          title: post.title,
          slug: post.slug,
          tags: post.tags,
          content: post.content as JSONContent,
          contentHtml: post.content_html,
          status: post.status,
          series: post.series,
          seriesOrder: post.series_order,
        }}
      />
      <PostDangerZone id={post.id} title={post.title} status={post.status} />
    </div>
  );
}
