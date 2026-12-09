import Link from "next/link";
import { SetupNotice } from "@/components/setup-notice";
import { formatDate } from "@/lib/format-date";
import { getPublishedPosts } from "@/lib/posts/queries";

export default async function HomePage() {
  const result = await getPublishedPosts();

  return (
    <section className="grid gap-8">
      <h1 className="text-3xl font-bold tracking-tight">최근 글</h1>
      {result.status === "unconfigured" ? (
        <SetupNotice />
      ) : result.status === "error" ? (
        <p className="text-muted-foreground">
          글 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요.
        </p>
      ) : result.posts.length === 0 ? (
        <p className="text-muted-foreground">아직 발행된 글이 없습니다.</p>
      ) : (
        <ul className="grid gap-6">
          {result.posts.map((post) => (
            <li key={post.slug}>
              <Link href={`/posts/${post.slug}`} className="group grid gap-1">
                <h2 className="text-xl font-semibold group-hover:underline">
                  {post.title}
                </h2>
                {post.published_at && (
                  <time
                    dateTime={post.published_at}
                    className="text-muted-foreground text-sm"
                  >
                    {formatDate(post.published_at)}
                  </time>
                )}
                {post.excerpt && (
                  <p className="text-muted-foreground line-clamp-2">
                    {post.excerpt}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
