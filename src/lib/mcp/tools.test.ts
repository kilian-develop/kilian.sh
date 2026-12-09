import type { JSONContent } from "@tiptap/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { markdownToDoc } from "@/lib/posts/markdown/to-doc";
import type { BlogClient } from "@/lib/posts/save";
import { fakePostsDb } from "@/test/fake-posts-db";
import { fakeStorage } from "@/test/fake-storage";
import { createBlogTools, REVALIDATE_WARNING, type ToolResult } from "./tools";

const doc = (md: string) => markdownToDoc(md);
const row = (
  slug: string,
  status: "draft" | "published",
  md = "본문입니다",
  extra = {},
) => {
  const { content, html } = doc(md);
  return {
    id: `id-${slug}`,
    slug,
    title: `T-${slug}`,
    status,
    content: content as never,
    content_html: html,
    published_at: status === "published" ? "2025-12-01T00:00:00Z" : null,
    ...extra,
  };
};

function setup(
  rows = [
    row("draft-1", "draft"),
    row("live-1", "published"),
    row("about", "published", "소개 본문"),
  ],
) {
  const db = fakePostsDb(rows);
  const storage = fakeStorage();
  const revalidate = vi.fn(async () => true);
  const tools = createBlogTools({
    supabase: {
      ...db.client,
      storage: storage.storage,
    } as unknown as BlogClient,
    siteUrl: "https://kilian.sh",
    revalidate,
  });
  return { db, storage, tools, revalidate };
}
const ok = (r: ToolResult) => {
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe("blog MCP tools", () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it("list_posts leaves out the About page and filters by status", async () => {
    const all = ok(await s.tools.list_posts({})).data as { slug: string }[];
    expect(all.map((p) => p.slug).sort()).toEqual(["draft-1", "live-1"]);
    const drafts = ok(await s.tools.list_posts({ status: "draft" })).data as {
      slug: string;
    }[];
    expect(drafts.map((p) => p.slug)).toEqual(["draft-1"]);
  });

  it("list_tags counts tags in use", async () => {
    s = setup([
      row("a", "draft", "x", { tags: ["Java"] }),
      row("b", "published", "x", { tags: ["Java", "JPA"] }),
    ]);
    expect(ok(await s.tools.list_tags()).data).toEqual([
      { tag: "Java", count: 2 },
      { tag: "JPA", count: 1 },
    ]);
  });

  it("get_post returns the body as markdown", async () => {
    s = setup([
      row("a", "draft", '문장^[주석]\n\n```java title="A.java"\nx\n```'),
    ]);
    const r = ok(await s.tools.get_post({ slug: "a" }));
    expect(r.data).toMatchObject({
      slug: "a",
      status: "draft",
      markdown: '문장^[주석]\n\n```java title="A.java"\nx\n```\n',
      url: "https://kilian.sh/posts/a",
    });
  });

  it("post tools never touch the About page", async () => {
    for (const r of [
      await s.tools.get_post({ slug: "about" }),
      await s.tools.update_published_post({ slug: "about", title: "x" }),
      await s.tools.publish_post({ slug: "about" }),
    ]) {
      expect(r).toEqual({ ok: false, error: "글을 찾을 수 없습니다: about" });
    }
  });

  it("create_post saves a draft by default without refreshing the site", async () => {
    const r = ok(
      await s.tools.create_post({
        title: "새 글",
        markdown: "## 안녕\n\n내용",
        tags: ["java"],
      }),
    );
    const saved = s.db.rows.find((p) => p.title === "새 글")!;
    expect(saved).toMatchObject({
      status: "draft",
      published_at: null,
      slug: "새-글",
    });
    expect((saved.content as JSONContent).content?.[0]).toMatchObject({
      type: "heading",
    });
    expect(saved.content_html).toContain("<h2>안녕</h2>");
    expect(r.text).toContain("https://kilian.sh/posts/%EC%83%88-%EA%B8%80");
    expect(r.text).toContain(
      "미리보기: https://kilian.sh/preview/%EC%83%88-%EA%B8%80",
    );
    expect(s.revalidate).not.toHaveBeenCalled();
  });

  it("create_post with publish: true publishes and refreshes", async () => {
    ok(
      await s.tools.create_post({
        title: "공개 글",
        slug: "pub",
        markdown: "내용",
        publish: true,
      }),
    );
    const saved = s.db.rows.find((p) => p.slug === "pub")!;
    expect(saved.status).toBe("published");
    expect(saved.published_at).not.toBeNull();
    expect(s.revalidate).toHaveBeenCalledOnce();
  });

  it("create_post reports conversion warnings", async () => {
    const r = ok(
      await s.tools.create_post({
        title: "표",
        slug: "t",
        markdown: "| a |\n|---|\n| 1 |",
      }),
    );
    expect(r.warnings).toContain("표는 지원하지 않아 텍스트로 넣었습니다");
  });

  it("update_post edits a draft and refuses a published post", async () => {
    ok(
      await s.tools.update_post({
        slug: "draft-1",
        title: "고친 제목",
        markdown: "새 본문",
      }),
    );
    const d = s.db.rows.find((p) => p.slug === "draft-1")!;
    expect(d).toMatchObject({ title: "고친 제목", status: "draft" });
    expect(d.content_html).toContain("새 본문");

    expect(await s.tools.update_post({ slug: "live-1", title: "x" })).toEqual({
      ok: false,
      error: "공개된 글입니다. update_published_post를 쓰세요",
    });
  });

  it("puts posts in a series, keeps it when left out, and shows it in get_post", async () => {
    const { tools, db } = setup();
    await tools.create_post({
      title: "새 글",
      markdown: "본문",
      slug: "new",
      series: "캐시",
      seriesOrder: 1,
    });
    expect(db.rows.find((r) => r.slug === "new")).toMatchObject({
      series: "캐시",
      series_order: 1,
    });
    await tools.update_post({ slug: "new", title: "새 제목" });
    expect(db.rows.find((r) => r.slug === "new")).toMatchObject({
      series: "캐시",
      series_order: 1,
    });
    const read = await tools.get_post({ slug: "new" });
    expect(read.ok && read.data).toMatchObject({
      series: "캐시",
      series_order: 1,
    });
    await tools.update_post({ slug: "new", series: null, seriesOrder: null });
    expect(db.rows.find((r) => r.slug === "new")).toMatchObject({
      series: null,
      series_order: null,
    });
  });

  it("update_post keeps the body when no markdown is given", async () => {
    const before = s.db.rows.find((p) => p.slug === "draft-1")!.content_html;
    ok(await s.tools.update_post({ slug: "draft-1", tags: ["Go"] }));
    const d = s.db.rows.find((p) => p.slug === "draft-1")!;
    expect(d.content_html).toBe(before);
    expect(d.tags).toEqual(["Go"]);
  });

  it("update_published_post edits a live post, refreshes, and refuses drafts", async () => {
    ok(
      await s.tools.update_published_post({
        slug: "live-1",
        markdown: "바뀐 본문",
      }),
    );
    const live = s.db.rows.find((p) => p.slug === "live-1")!;
    expect(live).toMatchObject({
      status: "published",
      published_at: "2025-12-01T00:00:00Z",
    });
    expect(live.content_html).toContain("바뀐 본문");
    expect(s.revalidate).toHaveBeenCalledOnce();

    expect(
      await s.tools.update_published_post({ slug: "draft-1", title: "x" }),
    ).toEqual({
      ok: false,
      error: "초안입니다. update_post를 쓰세요",
    });
  });

  it("publish_post publishes a draft once", async () => {
    ok(await s.tools.publish_post({ slug: "draft-1" }));
    expect(s.db.rows.find((p) => p.slug === "draft-1")!.status).toBe(
      "published",
    );
    expect(s.revalidate).toHaveBeenCalledOnce();
    const again = ok(await s.tools.publish_post({ slug: "draft-1" }));
    expect(again.text).toContain("이미 공개된 글입니다");
  });

  it("warns when the site cache could not be refreshed", async () => {
    s.revalidate.mockResolvedValue(false);
    const r = ok(await s.tools.publish_post({ slug: "draft-1" }));
    expect(r.warnings).toContain(REVALIDATE_WARNING);
  });

  it("get_about reads the About page as markdown", async () => {
    expect(ok(await s.tools.get_about()).data).toMatchObject({
      markdown: "소개 본문\n",
    });
    s = setup([]);
    expect(ok(await s.tools.get_about()).text).toBe("소개 글이 아직 없습니다");
  });

  it("update_about creates or updates the About page and refreshes", async () => {
    s = setup([]);
    ok(await s.tools.update_about({ markdown: "안녕하세요" }));
    expect(s.db.rows[0]).toMatchObject({
      slug: "about",
      title: "소개",
      status: "published",
    });
    ok(await s.tools.update_about({ title: "About", markdown: "바뀜" }));
    expect(s.db.rows).toHaveLength(1);
    expect(s.db.rows[0].title).toBe("About");
    expect(s.revalidate).toHaveBeenCalledTimes(2);
  });

  it("passes on saving errors", async () => {
    const r = await s.tools.create_post({
      title: "dup",
      slug: "live-1",
      markdown: "x",
    });
    expect(r).toEqual({ ok: false, error: "이미 사용 중인 주소입니다" });
  });

  it("upload_image returns the URL and a markdown line to paste", async () => {
    const { mkdtemp, writeFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const p = join(await mkdtemp(join(tmpdir(), "tools-")), "a.png");
    await writeFile(
      p,
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    const r = ok(
      await s.tools.upload_image({ path: p, slug: "draft-1", alt: "구조" }),
    );
    const url = "https://storage.test/public/post-images/draft-1/a.png";
    expect(r.data).toEqual({ url, markdown: `![구조](${url})` });
    expect(r.text).toContain(`![구조](${url})`);
    expect(s.revalidate).not.toHaveBeenCalled();
    const bad = await s.tools.upload_image({ path: "rel.png" });
    expect(bad.ok).toBe(false);
  });

  it("update_post answers with the preview link", async () => {
    const r = ok(
      await s.tools.update_post({ slug: "draft-1", title: "새 제목" }),
    );
    expect(r.text).toContain("미리보기: https://kilian.sh/preview/draft-1");
  });
});
