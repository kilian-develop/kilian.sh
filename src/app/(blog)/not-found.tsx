import Link from "next/link";

export default function NotFound() {
  return (
    <section className="max-w-[640px]">
      <h1 className="mb-4 text-[28px] font-bold">페이지를 찾을 수 없습니다</h1>
      <p className="text-ink-2 mb-8 text-lg leading-relaxed">
        주소가 바뀌었거나 없는 글입니다.
      </p>
      <p className="flex gap-6 text-base">
        <Link href="/">홈으로</Link>
        <Link href="/archive">글 목록</Link>
      </p>
    </section>
  );
}
