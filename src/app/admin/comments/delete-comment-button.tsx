"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteComment } from "@/lib/comments/actions";

export function DeleteCommentButton({
  commentId,
  postId,
  authorName,
}: {
  commentId: string;
  postId: string;
  authorName: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm(`${authorName}의 댓글을 지울까요?`)) return;
    startTransition(async () => {
      const result = await deleteComment({ commentId, postId });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      aria-label={`${authorName}의 댓글 삭제`}
      onClick={remove}
    >
      삭제
    </Button>
  );
}
