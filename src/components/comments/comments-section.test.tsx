import { describe, expect, it, vi } from "vitest";
import { safeRedirectPath } from "@/lib/auth/guard";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/comments/queries", () => ({
  getCommentThread: async () => ({ comments: [], count: 0 }),
}));
const { CommentsSection } = await import("./comments-section");

describe("CommentsSection", () => {
  it("sends guests to login and back to this post's comments, a path login accepts as is", async () => {
    const el = await CommentsSection({ postId: "p1", slug: "첫-글" });
    const href: string = el.props.loginHref;
    const next = new URL(href, "http://x.invalid").searchParams.get("next")!;
    expect(next).toBe(`/posts/${encodeURIComponent("첫-글")}#comments`);
    expect(safeRedirectPath(next)).toBe(next);
    expect(el.props.postId).toBe("p1");
  });
});
