"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PostStatus } from "@/types/database";
import { deletePost, unpublishPost } from "./actions";

/** Unpublish and delete, kept apart from the editor's save buttons. */
export function PostDangerZone({
  id,
  title,
  status,
}: {
  id: string;
  title: string;
  status: PostStatus;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === title.trim();

  const unpublish = () => {
    if (
      !window.confirm(
        "이 글을 비공개(초안)로 바꿀까요? 독자에게 더 이상 보이지 않습니다.",
      )
    )
      return;
    startTransition(async () => {
      const result = await unpublishPost(id);
      if (!result.ok) return void toast.error(result.error);
      toast.success("비공개로 전환했습니다");
      router.refresh();
    });
  };

  const remove = () => {
    startTransition(async () => {
      const result = await deletePost(id, typed);
      if (!result.ok) return void toast.error(result.error);
      toast.success("글을 삭제했습니다");
      router.push("/admin");
    });
  };

  return (
    <section
      aria-labelledby="danger-title"
      className="border-destructive/40 grid gap-5 rounded-lg border p-5"
    >
      <h2 id="danger-title" className="font-serif text-lg font-bold">
        공개 상태와 삭제
      </h2>
      {status === "published" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-2 text-sm">
            비공개로 바꾸면 초안이 되어 독자에게 보이지 않습니다. 다시 발행할 수
            있습니다.
          </p>
          <Button variant="outline" disabled={isPending} onClick={unpublish}>
            비공개로 전환
          </Button>
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="confirm-delete">
          삭제하려면 제목 &ldquo;{title}&rdquo;을 그대로 입력하세요
        </Label>
        <p className="text-ink-3 text-xs">
          글과 달린 댓글이 모두 지워지며 되돌릴 수 없습니다.
        </p>
        <div className="flex gap-2">
          <Input
            id="confirm-delete"
            value={typed}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
          />
          <Button
            variant="destructive"
            disabled={isPending || !matches}
            onClick={remove}
          >
            완전히 삭제
          </Button>
        </div>
      </div>
    </section>
  );
}
