import type { Comment, Profile } from "@/types/database";

export type CommentRow = Pick<
  Comment,
  | "id"
  | "user_id"
  | "parent_id"
  | "body"
  | "deleted_at"
  | "edited_at"
  | "created_at"
>;
export type CommentAuthor = Pick<
  Profile,
  "id" | "display_name" | "avatar_url" | "role"
>;

export type ThreadComment = {
  id: string;
  /** null once deleted, so nobody can tell (or act as) who wrote it. */
  userId: string | null;
  author: { name: string; avatarUrl: string | null; isAdmin: boolean } | null;
  body: string;
  createdAt: string;
  /** When the author last changed the text; null if never, or once deleted. */
  editedAt: string | null;
  deleted: boolean;
  replies: ThreadComment[];
};

export type CommentThread = { comments: ThreadComment[]; count: number };

const byCreated = (a: CommentRow, b: CommentRow) =>
  a.created_at.localeCompare(b.created_at);

/**
 * Nests replies under their top-level comment, oldest first. A deleted comment keeps its
 * place only while it has replies, and shows neither its author nor its text.
 */
export function buildThread(
  rows: CommentRow[],
  profiles: CommentAuthor[],
): CommentThread {
  const authors = new Map(profiles.map((p) => [p.id, p]));
  const toComment = (
    r: CommentRow,
    replies: ThreadComment[],
  ): ThreadComment => {
    const deleted = r.deleted_at !== null;
    const profile = authors.get(r.user_id);
    return {
      id: r.id,
      userId: deleted ? null : r.user_id,
      author: deleted
        ? null
        : {
            name: profile?.display_name || "알 수 없음",
            avatarUrl: profile?.avatar_url ?? null,
            isAdmin: profile?.role === "admin",
          },
      body: deleted ? "" : r.body,
      createdAt: r.created_at,
      editedAt: deleted ? null : r.edited_at,
      deleted,
      replies,
    };
  };

  const sorted = [...rows].sort(byCreated);
  const comments = sorted
    .filter((r) => r.parent_id === null)
    .map((top) =>
      toComment(
        top,
        sorted
          .filter((r) => r.parent_id === top.id && r.deleted_at === null)
          .map((r) => toComment(r, [])),
      ),
    )
    .filter((c) => !c.deleted || c.replies.length > 0);

  const count = comments.reduce(
    (n, c) => n + (c.deleted ? 0 : 1) + c.replies.length,
    0,
  );
  return { comments, count };
}
