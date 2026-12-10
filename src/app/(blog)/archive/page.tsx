import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { SetupNotice } from "@/components/setup-notice";
import { EmptyState } from "@/components/post/empty-state";
import { PostList } from "@/components/post/post-list";
import { yearOf } from "@/lib/format-date";
import { getPublishedPosts, type PostSummary } from "@/lib/posts/queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/archive", {
    title: "글 목록",
  });
}

function byYear(posts: PostSummary[]): [number, PostSummary[]][] {
  const groups = new Map<number, PostSummary[]>();
  for (const post of posts) {
    if (!post.published_at) continue;
    const year = yearOf(post.published_at);
    groups.set(year, [...(groups.get(year) ?? []), post]);
  }
  return [...groups].sort(([a], [b]) => b - a);
}

export default async function ArchivePage() {
  const result = await getPublishedPosts();
  if (result.status === "unconfigured") return <SetupNotice />;
  if (result.status === "error")
    return (
      <EmptyState>
        글 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요.
      </EmptyState>
    );

  return (
    <section>
      <h1 className="mb-10 text-[28px] font-bold">글 목록</h1>
      {result.posts.length === 0 ? (
        <EmptyState>아직 발행된 글이 없습니다.</EmptyState>
      ) : (
        <div className="flex flex-col gap-12">
          {byYear(result.posts).map(([year, posts]) => (
            <section key={year}>
              <h2 className="text-ink-3 mb-4 font-mono text-sm">{year}</h2>
              <PostList posts={posts} />
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
