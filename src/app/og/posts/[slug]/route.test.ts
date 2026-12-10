import { describe, expect, it, vi } from "vitest";

const ogCard = vi.fn(
  async (args: { title: string; meta: string }) =>
    new Response(JSON.stringify(args)),
);
const getPublishedPost = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/seo/og-card", () => ({
  ogCard: (a: { title: string; meta: string }) => ogCard(a),
}));
vi.mock("@/lib/site-settings", () => ({
  getSiteIntro: async () => "저장된 소개",
}));
vi.mock("@/lib/posts/queries", () => ({
  getPublishedPost: (s: string) => getPublishedPost(s),
}));

const { GET } = await import("./route");
const call = (slug: string) =>
  GET(new Request("http://x"), { params: Promise.resolve({ slug }) });

describe("GET /og/posts/[slug]", () => {
  it("draws the post title with date and tags", async () => {
    getPublishedPost.mockResolvedValue({
      title: "첫 글",
      published_at: "2025-12-03T00:00:00Z",
      tags: ["Java", "JPA"],
    });
    await call(encodeURIComponent("첫 글"));
    expect(getPublishedPost).toHaveBeenCalledWith("첫 글");
    expect(ogCard).toHaveBeenLastCalledWith({
      title: "첫 글",
      meta: "2025.12.03  —  Java · JPA",
    });
  });

  it("falls back to the site card for an unknown post", async () => {
    getPublishedPost.mockResolvedValue(null);
    await call("nope");
    expect(ogCard).toHaveBeenLastCalledWith({
      title: "kilian.sh",
      meta: "저장된 소개",
    });
  });
});
