"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addComment, deleteComment, editComment } from "@/lib/comments/actions";
import { COMMENT_MAX_LENGTH } from "@/lib/comments/limits";
import type { CommentThread, ThreadComment } from "@/lib/comments/thread";
import { formatDate } from "@/lib/format-date";

export type CommentViewer =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; id: string; isAdmin: boolean };

type ListProps = {
  thread: CommentThread;
  viewer: CommentViewer;
  postId: string;
  loginHref: string;
};

export function CommentList({ thread, viewer, postId, loginHref }: ListProps) {
  return (
    <section
      id="comments"
      aria-labelledby="comments-title"
      className="border-rule max-w-measure mt-16 scroll-mt-8 border-t pt-8"
    >
      <h2 id="comments-title" className="mb-6 text-lg font-bold">
        {thread.count > 0 ? `댓글 ${thread.count}개` : "댓글"}
      </h2>

      {thread.comments.length > 0 && (
        <ol className="mb-10 grid gap-8">
          {thread.comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              viewer={viewer}
              postId={postId}
              canReply
            />
          ))}
        </ol>
      )}

      {viewer.status === "user" && (
        <CommentForm postId={postId} parentId={null} label="댓글" />
      )}
      {viewer.status === "guest" && (
        <a
          href={loginHref}
          className="border-rule-strong inline-flex rounded-lg border px-4 py-2.5 text-sm font-medium no-underline"
        >
          구글로 로그인하고 댓글 쓰기
        </a>
      )}
    </section>
  );
}

function CommentItem({
  comment,
  viewer,
  postId,
  canReply,
}: {
  comment: ThreadComment;
  viewer: CommentViewer;
  postId: string;
  canReply: boolean;
}) {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const user = viewer.status === "user" ? viewer : null;
  const mayDelete =
    !comment.deleted && !!user && (user.isAdmin || user.id === comment.userId);
  const mayReply = canReply && !comment.deleted && !!user;
  // Only the author: the admin may delete others' words but not rewrite them.
  const mayEdit = !comment.deleted && !!user && user.id === comment.userId;

  const remove = () => {
    if (!window.confirm("이 댓글을 지울까요?")) return;
    startDelete(async () => {
      const result = await deleteComment({ commentId: comment.id, postId });
      if (result.error) toast.error(result.error);
    });
  };

  return (
    <li>
      {comment.deleted || !comment.author ? (
        <p className="text-ink-3 text-[15px]">삭제된 댓글입니다</p>
      ) : (
        <article aria-label={`${comment.author.name}의 댓글`}>
          <header className="mb-1.5 flex items-center gap-2.5 text-sm">
            <Avatar name={comment.author.name} url={comment.author.avatarUrl} />
            <span className="font-semibold">{comment.author.name}</span>
            {comment.author.isAdmin && (
              <span className="border-rule-strong text-ink-2 rounded border px-1.5 text-xs">
                글쓴이
              </span>
            )}
            <time dateTime={comment.createdAt} className="text-ink-3">
              {formatDate(comment.createdAt)}
            </time>
            {comment.editedAt && (
              <span
                className="text-ink-3 text-xs"
                title={`${formatDate(comment.editedAt)} 수정`}
              >
                (수정됨)
              </span>
            )}
          </header>
          {editing ? (
            <div className="pl-[38px]">
              <EditForm
                comment={comment}
                postId={postId}
                onDone={() => setEditing(false)}
              />
            </div>
          ) : (
            <p className="pl-[38px] text-[15px] leading-[1.75] break-words whitespace-pre-wrap">
              {comment.body}
            </p>
          )}
          {!editing && (mayReply || mayEdit || mayDelete) && (
            <div className="text-ink-3 mt-1 flex gap-1 pl-[30px]">
              {mayReply && (
                <Button
                  variant="ghost"
                  size="xs"
                  aria-expanded={replying}
                  onClick={() => setReplying((open) => !open)}
                >
                  답글
                </Button>
              )}
              {mayEdit && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setEditing(true)}
                >
                  수정
                </Button>
              )}
              {mayDelete && (
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={isDeleting}
                  onClick={remove}
                >
                  삭제
                </Button>
              )}
            </div>
          )}
        </article>
      )}

      {(comment.replies.length > 0 || replying) && (
        <div className="border-rule mt-5 ml-[13px] grid gap-6 border-l pl-6">
          {comment.replies.length > 0 && (
            <ol className="grid gap-6">
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  viewer={viewer}
                  postId={postId}
                  canReply={false}
                />
              ))}
            </ol>
          )}
          {replying && (
            <CommentForm
              postId={postId}
              parentId={comment.id}
              label="답글"
              onDone={() => setReplying(false)}
            />
          )}
        </div>
      )}
    </li>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    return (
      // Google avatars come from many hosts; a plain img avoids an image proxy for 28px.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={28}
        height={28}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="size-7 rounded-full"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="bg-muted text-ink-2 inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold"
    >
      {name.slice(0, 1)}
    </span>
  );
}

function CommentForm({
  postId,
  parentId,
  label,
  onDone,
}: {
  postId: string;
  parentId: string | null;
  label: "댓글" | "답글";
  onDone?: () => void;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const id = `comment-form-${parentId ?? "new"}`;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await addComment({ postId, parentId, body });
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setBody("");
      onDone?.();
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={COMMENT_MAX_LENGTH}
        rows={parentId ? 3 : 4}
        placeholder={parentId ? "답글을 남겨 주세요" : "댓글을 남겨 주세요"}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="border-input focus-visible:border-ring focus-visible:ring-ring/50 placeholder:text-muted-foreground aria-invalid:border-destructive w-full resize-y rounded-lg border bg-transparent px-3 py-2 text-[15px] leading-relaxed outline-none focus-visible:ring-3"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <span className="text-ink-3 mr-auto text-xs tabular-nums">
          {body.length}/{COMMENT_MAX_LENGTH}
        </span>
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            취소
          </Button>
        )}
        <Button type="submit" size="sm" disabled={isPending || !body.trim()}>
          {isPending ? "저장 중..." : `${label} 남기기`}
        </Button>
      </div>
    </form>
  );
}

function EditForm({
  comment,
  postId,
  onDone,
}: {
  comment: ThreadComment;
  postId: string;
  onDone: () => void;
}) {
  const [body, setBody] = useState(comment.body);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const id = `comment-edit-${comment.id}`;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await editComment({
        commentId: comment.id,
        postId,
        body,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor={id} className="sr-only">
        댓글 수정
      </label>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={COMMENT_MAX_LENGTH}
        rows={3}
        autoFocus
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive w-full resize-y rounded-lg border bg-transparent px-3 py-2 text-[15px] leading-relaxed outline-none focus-visible:ring-3"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <span className="text-ink-3 mr-auto text-xs tabular-nums">
          {body.length}/{COMMENT_MAX_LENGTH}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          취소
        </Button>
        <Button type="submit" size="sm" disabled={isPending || !body.trim()}>
          {isPending ? "저장 중..." : "수정 완료"}
        </Button>
      </div>
    </form>
  );
}
