"use client";

import { Button } from "@/components/ui/button";

export default function BlogError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-4">
      <h1 className="text-2xl font-bold">문제가 생겼습니다</h1>
      <p className="text-muted-foreground">
        글을 불러오지 못했습니다. 잠시 후 다시 시도하세요.
      </p>
      <Button variant="outline" onClick={() => retry()}>
        다시 시도
      </Button>
    </div>
  );
}
