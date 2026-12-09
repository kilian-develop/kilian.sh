import { beforeEach, describe, expect, it, vi } from "vitest";

const updateTag = vi.fn();
const unpublishPostRow = vi.fn();
const deletePostRow = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/posts/save", async (orig) => ({
  ...(await orig<object>()),
  unpublishPostRow: (...a: unknown[]) => unpublishPostRow(...a),
  deletePostRow: (...a: unknown[]) => deletePostRow(...a),
}));

const { unpublishPost, deletePost } = await import("./actions");
const { POSTS_TAG } = await import("@/lib/posts/cache-tags");
const { commentsTag } = await import("@/lib/comments/cache-tags");

beforeEach(() => vi.clearAllMocks());

describe("unpublishPost", () => {
  it("hides the post and refreshes cached posts", async () => {
    unpublishPostRow.mockResolvedValue({ ok: true });
    expect(await unpublishPost("p1")).toEqual({ ok: true });
    expect(unpublishPostRow).toHaveBeenCalledWith({}, "p1");
    expect(updateTag).toHaveBeenCalledWith(POSTS_TAG);
  });

  it("passes on a refusal without refreshing", async () => {
    unpublishPostRow.mockResolvedValue({ ok: false, error: "안 됨" });
    expect(await unpublishPost("p1")).toEqual({ ok: false, error: "안 됨" });
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("deletePost", () => {
  it("deletes with the typed title and refreshes posts and that post's comments", async () => {
    deletePostRow.mockResolvedValue({ ok: true, slug: "a" });
    expect(await deletePost("p1", "제목")).toEqual({ ok: true });
    expect(deletePostRow).toHaveBeenCalledWith({}, "p1", "제목");
    expect(updateTag).toHaveBeenCalledWith(POSTS_TAG);
    expect(updateTag).toHaveBeenCalledWith(commentsTag("p1"));
  });

  it("passes on a refusal without refreshing", async () => {
    deletePostRow.mockResolvedValue({
      ok: false,
      error: "제목이 일치하지 않습니다",
    });
    expect(await deletePost("p1", "x")).toEqual({
      ok: false,
      error: "제목이 일치하지 않습니다",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });
});
