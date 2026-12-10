import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const tables: Record<string, unknown[]> = {};
const calls: string[] = [];
function table(name: string) {
  const b = {
    select: () => b,
    is: (col: string) => (calls.push(`${name}.is.${col}`), b),
    order: () => b,
    limit: (n: number) => (calls.push(`${name}.limit.${n}`), b),
    in: () => b,
    then: (ok: (r: unknown) => unknown) =>
      Promise.resolve({ data: tables[name], error: null }).then(ok),
  };
  return b;
}
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: table }),
}));

const { getRecentComments, toAdminComments } = await import("./admin");

const comment = (id: string, extra = {}) => ({
  id,
  post_id: "p1",
  user_id: "u1",
  parent_id: null,
  body: `본문 ${id}`,
  created_at: "2026-12-10T01:00:00Z",
  ...extra,
});

describe("toAdminComments", () => {
  it("joins each comment with its post and author", () => {
    expect(
      toAdminComments(
        [
          comment("c1"),
          comment("c2", {
            parent_id: "c1",
            user_id: "gone",
            post_id: "missing",
          }),
        ],
        [{ id: "p1", title: "동시성", slug: "동시성-제어" }],
        [{ id: "u1", display_name: "독자" }],
      ),
    ).toEqual([
      {
        id: "c1",
        postId: "p1",
        postTitle: "동시성",
        postSlug: "동시성-제어",
        authorName: "독자",
        body: "본문 c1",
        createdAt: "2026-12-10T01:00:00Z",
        isReply: false,
      },
      {
        id: "c2",
        postId: "missing",
        postTitle: "(지워진 글)",
        postSlug: null,
        authorName: "이름 없음",
        body: "본문 c2",
        createdAt: "2026-12-10T01:00:00Z",
        isReply: true,
      },
    ]);
  });
});

describe("getRecentComments", () => {
  beforeEach(() => {
    calls.length = 0;
    tables.comments = [comment("c1")];
    tables.posts = [{ id: "p1", title: "T", slug: "t" }];
    tables.profiles = [{ id: "u1", display_name: "독자" }];
  });

  it("reads the newest 100 comments that are not deleted", async () => {
    const result = await getRecentComments();
    expect(result.map((c) => c.authorName)).toEqual(["독자"]);
    expect(calls).toEqual(["comments.is.deleted_at", "comments.limit.100"]);
  });
});
