import { describe, expect, it } from "vitest";
import { buildRss } from "./rss";

const post = {
  slug: "retry",
  title: "A & <B>",
  excerpt: 'say "hi"',
  published_at: "2025-12-03T00:00:00Z",
};

describe("buildRss", () => {
  it("describes the channel with the site intro", () => {
    const xml = buildRss([], "https://kilian.sh", "도메인 & 시스템");
    expect(xml).toContain("<description>도메인 &amp; 시스템</description>");
  });

  it("escapes XML in titles and descriptions", () => {
    const xml = buildRss([post], "https://kilian.sh", "소개");
    expect(xml).toContain("<title>A &amp; &lt;B&gt;</title>");
    expect(xml).toContain("<description>say &quot;hi&quot;</description>");
  });

  it("links each item to its post", () => {
    const xml = buildRss([post], "https://kilian.sh", "소개");
    expect(xml).toContain("<link>https://kilian.sh/posts/retry</link>");
    expect(xml).toContain(
      '<guid isPermaLink="true">https://kilian.sh/posts/retry</guid>',
    );
    expect(xml).toContain("<pubDate>Wed, 03 Dec 2025 00:00:00 GMT</pubDate>");
  });

  it("encodes non-ASCII slugs in links", () => {
    const xml = buildRss(
      [{ ...post, slug: "첫-글" }],
      "https://kilian.sh",
      "소개",
    );
    expect(xml).toContain(
      `<link>https://kilian.sh/posts/${encodeURIComponent("첫-글")}</link>`,
    );
  });

  it("produces a valid empty channel", () => {
    const xml = buildRss([], "https://kilian.sh", "소개");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<channel>");
    expect(xml).not.toContain("<item>");
    expect(
      new DOMParser()
        .parseFromString(xml, "application/xml")
        .querySelector("parsererror"),
    ).toBeNull();
  });
});
