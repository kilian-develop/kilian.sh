import { SetupNotice } from "@/components/setup-notice";
import type { PostsResult } from "@/lib/posts/queries";
import { countTags } from "@/lib/posts/tags";
import { SITE_INTRO } from "@/lib/site";
import { EmptyState } from "./empty-state";
import { PostList } from "./post-list";
import { TopicTabs } from "./topic-tabs";

/** Home and topic pages: intro, topic tabs, then the (filtered) post list. */
export function PostIndex({
  result,
  activeTag,
}: {
  result: PostsResult;
  activeTag: string | null;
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
      <p className="text-ink-2 mb-7 max-w-[640px] text-base leading-relaxed">
        {SITE_INTRO}
        {posts.length > 0 && ` 지금까지 ${posts.length}편을 썼습니다.`}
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
