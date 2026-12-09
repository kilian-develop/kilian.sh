import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const cacheTag = vi.fn();
const cacheLife = vi.fn();
vi.mock("next/cache", () => ({
  cacheTag: (t: string) => cacheTag(t),
  cacheLife: (p: string) => cacheLife(p),
}));
const createPublicClient = vi.fn();
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => createPublicClient(),
}));

const { getCommentThread } = await import("./queries");
const { commentsTag } = await import("./cache-tags");

const commentRows = [
  {
    id: "c1",
    user_id: "u1",
    parent_id: null,
    body: "질문",
    deleted_at: null,
    created_at: "2026-12-01T00:00:00Z",
  },
];
const calls: { table: string; method: string; args: unknown[] }[] = [];
let commentsError: { message: string } | null = null;

function fakeClient() {
  const table = (name: string, data: unknown, error: unknown = null) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order"]) {
      b[m] = (...args: unknown[]) => {
        calls.push({ table: name, method: m, args });
        return b;
      };
    }
    b.then = (ok: (v: unknown) => unknown) => ok({ data, error });
    return b;
  };
  return {
    from: (name: string) =>
      name === "comments"
        ? table(name, commentsError ? null : commentRows, commentsError)
        : table(name, [
            { id: "u1", display_name: "독자", avatar_url: null, role: "user" },
          ]),
  };
}

beforeEach(() => {
  calls.length = 0;
  commentsError = null;
  vi.clearAllMocks();
  createPublicClient.mockReturnValue(fakeClient());
});

describe("getCommentThread", () => {
  it("reads the post's comments with their authors, cached under the post's tag", async () => {
    const result = await getCommentThread("post-1");
    expect(result.count).toBe(1);
    expect(result.comments[0].author?.name).toBe("독자");
    expect(cacheTag).toHaveBeenCalledWith(commentsTag("post-1"));
    expect(calls).toContainEqual({
      table: "comments",
      method: "eq",
      args: ["post_id", "post-1"],
    });
    expect(calls).toContainEqual({
      table: "profiles",
      method: "in",
      args: ["id", ["u1"]],
    });
  });

  it("gives tags per post", () => {
    expect(commentsTag("a")).not.toBe(commentsTag("b"));
  });

  it("returns an empty thread without Supabase or when the read fails, so the post still renders", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getCommentThread("post-1")).toEqual({
      comments: [],
      count: 0,
    });
    createPublicClient.mockReturnValue(fakeClient());
    commentsError = { message: "relation does not exist" };
    expect(await getCommentThread("post-1")).toEqual({
      comments: [],
      count: 0,
    });
  });

  it("keeps a failed read only briefly, so a hiccup does not hide comments for long", async () => {
    commentsError = { message: "timeout" };
    await getCommentThread("post-1");
    expect(cacheLife).toHaveBeenCalledWith("minutes");
    cacheLife.mockClear();
    commentsError = null;
    await getCommentThread("post-1");
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
