"use client";

import { useViewer } from "@/components/account/use-viewer";
import type { CommentThread } from "@/lib/comments/thread";
import { CommentList } from "./comment-list";

export function Comments(props: {
  thread: CommentThread;
  postId: string;
  loginHref: string;
}) {
  return <CommentList {...props} viewer={useViewer()} />;
}
