"use client";

import type { CommentThread } from "@/lib/comments/thread";
import { CommentList } from "./comment-list";
import { useCommentViewer } from "./use-comment-viewer";

export function Comments(props: {
  thread: CommentThread;
  postId: string;
  loginHref: string;
}) {
  return <CommentList {...props} viewer={useCommentViewer()} />;
}
