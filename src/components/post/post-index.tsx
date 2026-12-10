import { SetupNotice } from "@/components/setup-notice";
import type { PostsResult } from "@/lib/posts/queries";
import { countTags } from "@/lib/posts/tags";
import { EmptyState } from "./empty-state";
import { PostList } from "./post-list";
import { TopicTabs } from "./topic-tabs";

/** Home and topic pages: intro, topic tabs, then the (filtered) post list. */
export function PostIndex({
  result,
  activeTag,
  intro,
}: {
  result: PostsResult;
  activeTag: string | null;
  /** The site intro line, from getSiteIntro. */
  intro: string;
}) {
  if (result.status === "unconfigured") return <SetupNotice />;
  if (result.status === "error")
    return (
      <EmptyState>
        글 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요.
      </EmptyState>
    );

  const { posts } = result;
  const shown = activeTag
    ? posts.filter((post) => post.tags.includes(activeTag))
    : posts;

  return (
    <section>
      <p className="text-ink-2 max-w-measure mb-7 text-base leading-relaxed">
        {intro}
      </p>
      {posts.length === 0 ? (
        <EmptyState>아직 발행된 글이 없습니다.</EmptyState>
      ) : (
        <>
          <TopicTabs
            total={posts.length}
            tags={countTags(posts)}
            activeTag={activeTag}
          />
          <PostList posts={shown} />
        </>
      )}
    </section>
  );
}
