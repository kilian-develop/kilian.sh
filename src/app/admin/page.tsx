import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format-date";
import { getAdminPostSummaries } from "@/lib/posts/preview";

// Admin pages read the signed-in admin's data for every request, so there is nothing
// to prefetch ahead of a click; navigations wait for the page instead of a skeleton.
export const instant = false;

export default async function AdminHomePage() {
  const posts = await getAdminPostSummaries();
  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <h1 className="font-serif text-2xl font-bold">대시보드</h1>
        <div className="flex gap-2">
          <Button
            nativeButton={false}
            render={<Link href="/admin/posts/new" className="no-underline" />}
          >
            새 글 쓰기
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/about" className="no-underline" />}
          >
            소개 수정
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/comments" className="no-underline" />}
          >
            댓글 관리
          </Button>
        </div>
      </div>

      <section className="grid gap-3">
        <h2 className="font-serif text-lg font-bold">글</h2>
        {posts.length === 0 ? (
          <p className="text-muted-foreground">아직 글이 없습니다.</p>
        ) : (
          <ul className="divide-border grid divide-y">
            {posts.map((post) => {
              const published = post.status === "published";
              const slug = encodeURIComponent(post.slug);
              return (
                <li
                  key={post.id}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5"
                >
                  <span
                    className={`rounded border px-1.5 text-xs ${published ? "border-foreground" : "text-muted-foreground"}`}
                  >
                    {published ? "공개" : "초안"}
                  </span>
                  <Link href={`/admin/posts/${post.id}/edit`}>
                    {post.title}
                  </Link>
                  <span className="text-muted-foreground text-sm">
                    {formatDate(post.updated_at)} 수정
                  </span>
                  <Link
                    href={published ? `/posts/${slug}` : `/preview/${slug}`}
                    aria-label={`${post.title} ${published ? "보기" : "미리보기"}`}
                    className="text-muted-foreground ml-auto text-sm"
                  >
                    {published ? "보기" : "미리보기"}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
