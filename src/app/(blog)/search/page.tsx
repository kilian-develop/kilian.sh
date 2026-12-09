import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/post/empty-state";
import { PostList } from "@/components/post/post-list";
import { searchPosts } from "@/lib/posts/queries";

export const metadata: Metadata = {
  title: "검색",
  robots: { index: false, follow: true },
};

type SearchProps = Pick<PageProps<"/search">, "searchParams">;

function queryOf(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function SearchForm({ q }: { q: string }) {
  return (
    <form
      action="/search"
      method="get"
      className="max-w-measure mb-10 flex flex-col gap-2 font-sans"
    >
      <label htmlFor="q" className="text-ink-2 text-sm">
        검색어
      </label>
      <div className="flex gap-3">
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          className="border-input focus-visible:border-foreground min-h-11 flex-1 border-b bg-transparent px-1 text-lg outline-none"
        />
        <button
          type="submit"
          className="min-h-11 px-2 underline underline-offset-4"
        >
          찾기
        </button>
      </div>
    </form>
  );
}

export async function SearchResults({ searchParams }: SearchProps) {
  const q = queryOf((await searchParams).q);
  if (!q)
    return (
      <>
        <SearchForm q="" />
        <EmptyState>제목이나 요약에 들어간 단어로 글을 찾습니다.</EmptyState>
      </>
    );

  const result = await searchPosts(q);
  return (
    <>
      <SearchForm q={q} />
      {result.status !== "ok" ? (
        <EmptyState>검색하지 못했습니다. 잠시 후 다시 시도하세요.</EmptyState>
      ) : result.posts.length === 0 ? (
        <EmptyState>{`'${q}'에 대한 글이 없습니다.`}</EmptyState>
      ) : (
        <PostList posts={result.posts} />
      )}
    </>
  );
}

export default function SearchPage({ searchParams }: SearchProps) {
  return (
    <section>
      <h1 className="mb-8 text-[28px] font-bold">검색</h1>
      <Suspense fallback={<SearchForm q="" />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
