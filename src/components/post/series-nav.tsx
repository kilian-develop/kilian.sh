import Link from "next/link";
import { getSeriesPosts, type SeriesPost } from "@/lib/posts/series";

export function SeriesNavView({
  name,
  posts,
  current,
}: {
  name: string;
  posts: SeriesPost[];
  current: string;
}) {
  const index = posts.findIndex((p) => p.slug === current);
  if (index < 0) return null;

  return (
    <nav
      aria-label={`${name} 시리즈`}
      className="border-rule max-w-measure mb-12 rounded-lg border px-5 py-4 font-sans"
    >
      <p className="mb-2 flex items-baseline gap-2 text-sm">
        <span className="text-ink-3">시리즈</span>
        <span className="font-semibold">{name}</span>
        <span className="text-ink-3 ml-auto tabular-nums">
          {index + 1}/{posts.length}
        </span>
      </p>
      <ol className="grid gap-1 text-[15px]">
        {posts.map((post, i) => (
          <li key={post.slug} className="flex gap-2.5">
            <span className="text-ink-3 w-5 shrink-0 text-right tabular-nums">
              {i + 1}.
            </span>
            {i === index ? (
              <span aria-current="page" className="font-semibold">
                {post.title}
              </span>
            ) : (
              <Link href={`/posts/${encodeURIComponent(post.slug)}`}>
                {post.title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The series box at the top of a post; nothing for posts outside a series. */
export async function SeriesNav({
  name,
  current,
}: {
  name: string;
  current: string;
}) {
  return (
    <SeriesNavView
      name={name}
      posts={await getSeriesPosts(name)}
      current={current}
    />
  );
}
