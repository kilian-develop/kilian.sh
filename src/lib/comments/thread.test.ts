import { describe, expect, it } from "vitest";
import { buildThread, type CommentRow } from "./thread";

const row = (r: Partial<CommentRow> & Pick<CommentRow, "id">): CommentRow => ({
  user_id: "u1",
  parent_id: null,
  body: "본문",
  deleted_at: null,
  edited_at: null,
  created_at: "2026-12-01T00:00:00Z",
  ...r,
});

const profiles = [
  {
    id: "u1",
    display_name: "독자",
    avatar_url: "https://a/1.png",
    role: "user" as const,
  },
  {
    id: "admin",
    display_name: "kilian",
    avatar_url: null,
    role: "admin" as const,
  },
];

describe("buildThread", () => {
  it("orders top-level comments and their replies oldest first, replies nested under their parent", () => {
    const { comments } = buildThread(
      [
        row({ id: "b", created_at: "2026-12-02T00:00:00Z" }),
        row({ id: "a-r2", parent_id: "a", created_at: "2026-12-04T00:00:00Z" }),
        row({ id: "a", created_at: "2026-12-01T00:00:00Z" }),
        row({
          id: "a-r1",
          parent_id: "a",
          user_id: "admin",
          created_at: "2026-12-03T00:00:00Z",
        }),
      ],
      profiles,
    );
    expect(comments.map((c) => c.id)).toEqual(["a", "b"]);
    expect(comments[0].replies.map((c) => c.id)).toEqual(["a-r1", "a-r2"]);
    expect(comments[1].replies).toEqual([]);
  });

  it("attaches author name, avatar and admin flag, with a fallback name", () => {
    const { comments } = buildThread(
      [
        row({ id: "a" }),
        row({ id: "b", user_id: "admin", created_at: "2026-12-02T00:00:00Z" }),
        row({ id: "c", user_id: "gone", created_at: "2026-12-03T00:00:00Z" }),
      ],
      profiles,
    );
    expect(comments.map((c) => c.author)).toEqual([
      { name: "독자", avatarUrl: "https://a/1.png", isAdmin: false },
      { name: "kilian", avatarUrl: null, isAdmin: true },
      { name: "알 수 없음", avatarUrl: null, isAdmin: false },
    ]);
    expect(comments[0].userId).toBe("u1");
  });

  it("hides who wrote a deleted comment and what it said, keeping its replies", () => {
    const { comments, count } = buildThread(
      [
        row({ id: "a", body: "", deleted_at: "2026-12-05T00:00:00Z" }),
        row({ id: "a-r1", parent_id: "a", created_at: "2026-12-02T00:00:00Z" }),
      ],
      profiles,
    );
    expect(comments[0]).toMatchObject({
      id: "a",
      deleted: true,
      author: null,
      userId: null,
      body: "",
    });
    expect(comments[0].replies).toHaveLength(1);
    expect(count).toBe(1);
  });

  it("drops deleted comments with nothing under them and replies whose parent is missing", () => {
    const { comments, count } = buildThread(
      [
        row({ id: "a", body: "", deleted_at: "2026-12-05T00:00:00Z" }),
        row({ id: "orphan", parent_id: "nope" }),
        row({ id: "b" }),
      ],
      profiles,
    );
    expect(comments.map((c) => c.id)).toEqual(["b"]);
    expect(count).toBe(1);
  });

  it("counts every visible comment and reply", () => {
    const { count } = buildThread(
      [row({ id: "a" }), row({ id: "a-r", parent_id: "a" }), row({ id: "b" })],
      profiles,
    );
    expect(count).toBe(3);
  });

  it("carries when a comment was edited, and hides it for deleted ones", () => {
    const { comments } = buildThread(
      [
        row({ id: "e", edited_at: "2026-12-02T00:00:00Z" }),
        row({
          id: "d",
          deleted_at: "2026-12-03T00:00:00Z",
          edited_at: "2026-12-02T00:00:00Z",
        }),
        row({ id: "r", parent_id: "d" }),
      ],
      profiles,
    );
    expect(comments.map((c) => [c.id, c.editedAt])).toEqual([
      ["e", "2026-12-02T00:00:00Z"],
      ["d", null],
    ]);
    expect(comments[1].replies[0].editedAt).toBeNull();
  });
});
