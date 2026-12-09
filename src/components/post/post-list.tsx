import Link from "next/link";
import { formatDotDate } from "@/lib/format-date";
import type { PostSummary } from "@/lib/posts/queries";

/** Date + title rows, as in mockup 12. */
export function PostList({ posts }: { posts: PostSummary[] }) {
  return (
    <ul className="flex max-w-[680px] flex-col gap-3 text-lg leading-relaxed">
      {posts.map((post) => (
        <li key={post.slug} className="flex items-baseline gap-5">
          <time
            dateTime={post.published_at ?? undefined}
            className="text-ink-3 w-[84px] flex-none font-mono text-[13px]"
          >
            {post.published_at ? formatDotDate(post.published_at) : ""}
          </time>
          <Link href={`/posts/${encodeURIComponent(post.slug)}`}>
            {post.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
