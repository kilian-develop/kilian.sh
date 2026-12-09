import Link from "next/link";
import { Fragment } from "react";
import { formatDate } from "@/lib/format-date";
import { topicHref } from "@/lib/posts/tags";
import type { Post } from "@/types/database";

/** Title, date and tags above a post body; shared by the post page and the draft preview. */
export function PostHeader({
  post,
}: {
  post: Pick<Post, "title" | "published_at" | "tags">;
}) {
  return (
    <header className="max-w-measure mb-14">
      <h1 className="mb-4 text-[28px] leading-[1.4] font-bold tracking-[-0.01em] sm:text-[34px]">
        {post.title}
      </h1>
      <p className="text-ink-3 text-[15px]">
        {post.published_at && (
          <time dateTime={post.published_at}>
            {formatDate(post.published_at)}
          </time>
        )}
        {post.published_at && post.tags.length > 0 && " · "}
        {post.tags.map((t, i) => (
          <Fragment key={t}>
            {i > 0 && ", "}
            <Link href={topicHref(t)} className="text-ink-3">
              {t}
            </Link>
          </Fragment>
        ))}
      </p>
    </header>
  );
}
