import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PostSkeleton } from "@/components/ui/skeleton";
import { PostBody } from "@/components/post/post-body";
import { PostHeader } from "@/components/post/post-header";
import { decodeParam } from "@/lib/decode-param";
import { getPostForPreview } from "@/lib/posts/preview";
import { PublishButton } from "../publish-button";

export const metadata: Metadata = {
  title: "초안 미리보기",
  robots: { index: false, follow: false },
};

type PreviewProps = Pick<PageProps<"/preview/[slug]">, "params">;

/** A draft (or published post) exactly as the post page would show it; admins only, never cached. */
export async function PreviewContent({ params }: PreviewProps) {
  const slug = decodeParam((await params).slug);
  const result = await getPostForPreview(slug);
  if (result.status === "login") {
    redirect(
      `/login?next=${encodeURIComponent(`/preview/${encodeURIComponent(slug)}`)}`,
    );
  }
  if (result.status !== "ok") notFound();
  const { post } = result;
  const publicHref = `/posts/${encodeURIComponent(post.slug)}`;

  return (
    <article>
      <aside
        role="note"
        className="border-rule text-ink-2 max-w-measure mb-10 border-y py-3 font-sans text-sm"
      >
        {post.status === "published" ? (
          <>
            공개된 글입니다 · <Link href={publicHref}>공개 페이지 보기</Link>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>초안 미리보기 · 아직 공개되지 않은 글입니다</span>
            <span className="flex items-center gap-3">
              <Link href={`/admin/posts/${post.id}/edit`}>수정하기</Link>
              <PublishButton id={post.id} slug={post.slug} />
            </span>
          </div>
        )}
      </aside>
      <PostHeader post={post} />
      <PostBody toc html={post.content_html} />
    </article>
  );
}

export default function PreviewPage({ params }: PreviewProps) {
  return (
    <Suspense fallback={<PostSkeleton />}>
      <PreviewContent params={params} />
    </Suspense>
  );
}
