import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { getCommentThread } = await import("./queries");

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

function fakeClient(user: { id: string } | null, isAdmin = false) {
  const table = (name: string, data: unknown) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order"]) {
      b[m] = (...args: unknown[]) => {
        calls.push({ table: name, method: m, args });
        return b;
      };
    }
    b.then = (ok: (v: unknown) => unknown) => ok({ data, error: null });
    return b;
  };
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    rpc: async () => ({ data: isAdmin, error: null }),
    from: (name: string) =>
      name === "comments"
        ? table(name, commentRows)
        : table(name, [
            { id: "u1", display_name: "독자", avatar_url: null, role: "user" },
          ]),
  };
}

beforeEach(() => {
  calls.length = 0;
});

describe("getCommentThread", () => {
  it("loads the post's comments with their authors, and nobody as viewer when logged out", async () => {
    createClient.mockResolvedValue(fakeClient(null));
    const result = await getCommentThread("post-1");
    expect(result.viewer).toBeNull();
    expect(result.count).toBe(1);
    expect(result.comments[0].author?.name).toBe("독자");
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

  it("reports the logged-in viewer and whether they are the admin", async () => {
    createClient.mockResolvedValue(fakeClient({ id: "u9" }, true));
    expect((await getCommentThread("post-1")).viewer).toEqual({
      id: "u9",
      isAdmin: true,
    });
  });

  it("returns an empty thread without Supabase", async () => {
    createClient.mockResolvedValue(null);
    expect(await getCommentThread("post-1")).toEqual({
      comments: [],
      count: 0,
      viewer: null,
    });
  });
});
