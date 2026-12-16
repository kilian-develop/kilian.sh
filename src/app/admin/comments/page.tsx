import Link from "next/link";
import { getRecentComments } from "@/lib/comments/admin";
import { formatDate } from "@/lib/format-date";
import { DeleteCommentButton } from "./delete-comment-button";

// Admin pages read the signed-in admin's data for every request, so there is nothing
// to prefetch ahead of a click; navigations wait for the page instead of a skeleton.
export const instant = false;

export default async function AdminCommentsPage() {
  const comments = await getRecentComments();
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="font-serif text-2xl font-bold">댓글 관리</h1>
        <p className="text-muted-foreground text-sm">
          최근 댓글 100개. 답글이 달린 댓글을 지우면 &quot;삭제된 댓글&quot;로
          남습니다.
        </p>
      </div>
      {comments.length === 0 ? (
        <p className="text-muted-foreground">아직 댓글이 없습니다.</p>
      ) : (
        <ul className="divide-border grid divide-y">
          {comments.map((c) => (
            <li key={c.id} className="grid gap-1 py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold">{c.authorName}</span>
                {c.isReply && (
                  <span className="text-muted-foreground rounded border px-1.5 text-xs">
                    답글
                  </span>
                )}
                <span className="text-muted-foreground">
                  {formatDate(c.createdAt)}
                </span>
                <span className="text-muted-foreground">·</span>
                {c.postSlug ? (
                  <Link
                    href={`/posts/${encodeURIComponent(c.postSlug)}#comments`}
                  >
                    {c.postTitle}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{c.postTitle}</span>
                )}
                <span className="ml-auto">
                  <DeleteCommentButton
                    commentId={c.id}
                    postId={c.postId}
                    authorName={c.authorName}
                  />
                </span>
              </div>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
