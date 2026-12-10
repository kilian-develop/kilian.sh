import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostsResult } from "@/lib/posts/queries";

const getPublishedPosts = vi.fn<() => Promise<PostsResult>>();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/site-settings", () => ({
  getSiteIntro: async () => "저장된 소개",
}));
vi.mock("@/lib/posts/queries", () => ({
  getPublishedPosts: () => getPublishedPosts(),
}));

const { GET } = await import("./route");

const post = (i: number) => ({
  slug: `p${i}`,
  title: `T${i}`,
  excerpt: null,
  published_at: "2025-12-03T00:00:00Z",
  updated_at: "2025-12-03T00:00:00Z",
  tags: [] as string[],
});

describe("GET /feed.xml", () => {
  beforeEach(() => getPublishedPosts.mockReset());

  it("serves an RSS document linking to posts", async () => {
    getPublishedPosts.mockResolvedValue({ status: "ok", posts: [post(1)] });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe(
      "application/rss+xml; charset=utf-8",
    );
    const xml = await res.text();
    expect(xml).toContain("<link>https://kilian.sh/posts/p1</link>");
    expect(xml).toContain("<description>저장된 소개</description>");
  });

  it("includes at most the 20 newest posts", async () => {
    getPublishedPosts.mockResolvedValue({
      status: "ok",
      posts: Array.from({ length: 25 }, (_, i) => post(i)),
    });
    const body = await (await GET()).text();
    expect(body.match(/<item>/g)).toHaveLength(20);
  });

  it("serves an empty feed when Supabase is not set up", async () => {
    getPublishedPosts.mockResolvedValue({ status: "unconfigured" });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain("<item>");
  });
});
