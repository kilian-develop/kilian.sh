import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate } from "@/lib/format-date";
import { getPublishedPost } from "@/lib/posts/queries";

function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/posts/[slug]">): Promise<Metadata> {
  const post = await getPublishedPost(decodeSlug((await params).slug));
  return post
    ? { title: post.title, description: post.excerpt ?? undefined }
    : {};
}

async function PostBody({
  params,
}: Pick<PageProps<"/posts/[slug]">, "params">) {
  const post = await getPublishedPost(decodeSlug((await params).slug));
  if (!post) notFound();

  return (
    <article className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-3xl font-bold tracking-tight">{post.title}</h1>
        {post.published_at && (
          <time
            dateTime={post.published_at}
            className="text-muted-foreground text-sm"
          >
            {formatDate(post.published_at)}
          </time>
        )}
      </header>
      {/* content_html is written only by admins (RLS), via the Tiptap editor. */}
      <div
        className="prose prose-neutral dark:prose-invert max-w-none"
        dangerouslySetInnerHTML={{ __html: post.content_html }}
      />
    </article>
  );
}

export default function PostPage({ params }: PageProps<"/posts/[slug]">) {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">불러오는 중...</p>}
    >
      <PostBody params={params} />
    </Suspense>
  );
}
