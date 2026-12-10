import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/site-settings", () => ({
  getSiteIntro: async () => "저장된 소개",
}));

const { blogPostingJsonLd, serializeJsonLd } = await import("./json-ld");
const { pageMetadata } = await import("./page-metadata");
import type { Post } from "@/types/database";

describe("serializeJsonLd", () => {
  it("cannot close the surrounding script tag", () => {
    const out = serializeJsonLd({ headline: "</script><x>" });
    expect(out).not.toContain("</script>");
    expect(out).toContain("\\u003c/script>");
    expect(JSON.parse(out)).toEqual({ headline: "</script><x>" });
  });
});

describe("blogPostingJsonLd", () => {
  const post = {
    slug: "첫 글",
    title: "Hello",
    published_at: "2025-12-03T00:00:00Z",
    updated_at: "2025-12-05T00:00:00Z",
    tags: ["Java", "JPA"],
  } as Post;

  it("describes the post with absolute, encoded urls", () => {
    const url = `https://kilian.sh/posts/${encodeURIComponent("첫 글")}`;
    expect(blogPostingJsonLd(post)).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Hello",
      datePublished: "2025-12-03T00:00:00Z",
      dateModified: "2025-12-05T00:00:00Z",
      author: { "@type": "Person", name: "kilian.sh" },
      keywords: "Java, JPA",
      url,
      mainEntityOfPage: url,
      image: `https://kilian.sh/og/posts/${encodeURIComponent("첫 글")}`,
    });
  });
});

describe("pageMetadata", () => {
  it("keeps the RSS alternate and site open graph defaults next to the canonical", async () => {
    const m = await pageMetadata("/archive", { title: "글 목록" });
    expect(m.alternates).toEqual({
      canonical: "/archive",
      types: { "application/rss+xml": "/feed.xml" },
    });
    expect(m.openGraph).toMatchObject({
      siteName: "kilian.sh",
      locale: "ko_KR",
      type: "website",
      url: "/archive",
      title: "글 목록",
      description: "저장된 소개",
      images: ["/opengraph-image"],
    });
  });
});
