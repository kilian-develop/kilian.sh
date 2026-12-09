"use client";

export default function BlogError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <section className="max-w-measure">
      <h1 className="mb-4 text-[28px] font-bold">문제가 생겼습니다</h1>
      <p className="text-ink-2 mb-8 text-lg leading-relaxed">
        글을 불러오지 못했습니다. 잠시 후 다시 시도하세요.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="min-h-8 underline underline-offset-4"
      >
        다시 시도
      </button>
    </section>
  );
}
