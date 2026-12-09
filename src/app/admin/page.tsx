import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format-date";
import { getDraftSummaries } from "@/lib/posts/preview";

export default async function AdminHomePage() {
  const drafts = await getDraftSummaries();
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
        </div>
      </div>

      <section className="grid gap-3">
        <h2 className="font-serif text-lg font-bold">초안</h2>
        {drafts.length === 0 ? (
          <p className="text-muted-foreground">초안이 없습니다.</p>
        ) : (
          <ul className="grid gap-2">
            {drafts.map((d) => (
              <li key={d.slug} className="flex items-baseline gap-3">
                <Link href={`/preview/${encodeURIComponent(d.slug)}`}>
                  {d.title}
                </Link>
                <span className="text-muted-foreground text-sm">
                  {formatDate(d.updated_at)} 수정
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
