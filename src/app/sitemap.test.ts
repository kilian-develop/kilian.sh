import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostsResult } from "@/lib/posts/queries";

const getPublishedPosts = vi.fn<() => Promise<PostsResult>>();
const getAboutPost = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/posts/queries", () => ({
  getPublishedPosts: () => getPublishedPosts(),
  getAboutPost: () => getAboutPost(),
}));

const { default: sitemap } = await import("./sitemap");

const post = {
  slug: "첫-글",
  title: "첫 글",
  excerpt: null,
  published_at: "2025-12-03T00:00:00Z",
  updated_at: "2025-12-05T00:00:00Z",
  tags: ["C#"],
};

describe("sitemap", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists static pages, posts with lastModified, topics and about", async () => {
    getPublishedPosts.mockResolvedValue({ status: "ok", posts: [post] });
    getAboutPost.mockResolvedValue({
      slug: "about",
      updated_at: "2025-12-01T00:00:00Z",
    });
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        "https://kilian.sh/",
        "https://kilian.sh/archive",
        "https://kilian.sh/about",
        `https://kilian.sh/posts/${encodeURIComponent("첫-글")}`,
        "https://kilian.sh/topics/C%23",
      ]),
    );
    expect(urls).not.toContain("https://kilian.sh/posts/about");
    const postEntry = entries.find((e) => e.url.includes("/posts/"));
    expect(postEntry?.lastModified).toBe("2025-12-05T00:00:00Z");
  });

  it("falls back to static pages when Supabase is not set up", async () => {
    getPublishedPosts.mockResolvedValue({ status: "unconfigured" });
    getAboutPost.mockResolvedValue(null);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual([
      "https://kilian.sh/",
      "https://kilian.sh/archive",
      "https://kilian.sh/privacy",
    ]);
  });
});
