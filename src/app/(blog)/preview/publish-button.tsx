"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { publishPost } from "@/app/admin/posts/actions";
import { Button } from "@/components/ui/button";

/** Publishes the previewed draft after a confirm, then opens its public page. */
export function PublishButton({ id, slug }: { id: string; slug: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const publish = () => {
    if (!window.confirm("이 글을 발행할까요? 독자에게 바로 공개됩니다."))
      return;
    startTransition(async () => {
      const result = await publishPost(id);
      if (!result.ok) return void toast.error(result.error);
      toast.success("글을 발행했습니다");
      router.push(`/posts/${encodeURIComponent(slug)}`);
    });
  };

  return (
    <Button size="sm" disabled={isPending} onClick={publish}>
      {isPending ? "발행하는 중…" : "발행하기"}
    </Button>
  );
}
