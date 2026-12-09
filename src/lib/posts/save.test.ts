import { afterEach, describe, expect, it, vi } from "vitest";
import { fakePostsDb } from "@/test/fake-posts-db";
import {
  deletePostRow,
  publishPostRow,
  saveAboutRow,
  unpublishPostRow,
  savePostRow,
  type BlogClient,
} from "./save";

const input = {
  title: "첫 글",
  slug: "첫-글",
  content: { type: "doc" },
  contentHtml: "<p>안녕하세요 첫 글입니다</p>",
  status: "draft" as const,
  tags: ["java"],
};
const asClient = (c: unknown) => c as BlogClient;

describe("savePostRow", () => {
  it("saves a draft without published_at and reuses existing tag spelling", async () => {
    const db = fakePostsDb([{ slug: "old", tags: ["Java"] }]);
    const result = await savePostRow(asClient(db.client), input);
    expect(result).toMatchObject({ ok: true, slug: "첫-글" });
    const row = db.rows.find((r) => r.slug === "첫-글")!;
    expect(row.tags).toEqual(["Java"]);
    expect(row.published_at).toBeNull();
    expect(row.excerpt).toBe("안녕하세요 첫 글입니다");
  });

  it("reports a slug already in use", async () => {
    const db = fakePostsDb([{ slug: "첫-글" }]);
    expect(await savePostRow(asClient(db.client), input)).toEqual({
      ok: false,
      error: "이미 사용 중인 주소입니다",
    });
  });

  it("rejects invalid input", async () => {
    const db = fakePostsDb();
    const result = await savePostRow(asClient(db.client), {
      ...input,
      slug: "about",
    });
    expect(result.ok).toBe(false);
    expect(db.rows).toHaveLength(0);
  });
});

describe("image sizes on save", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("stores the width and height of the site's own images", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    const header = new Uint8Array(24);
    header.set([0x89, 0x50, 0x4e, 0x47]);
    new DataView(header.buffer).setUint32(16, 640);
    new DataView(header.buffer).setUint32(20, 480);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(header)),
    );
    const src =
      "https://proj.supabase.co/storage/v1/object/public/post-images/a.png";
    const db = fakePostsDb();
    await savePostRow(asClient(db.client), {
      ...input,
      content: { type: "doc", content: [{ type: "image", attrs: { src } }] },
      contentHtml: `<img src="${src}">`,
    });
    expect(db.rows[0].content_html).toBe(
      `<img src="${src}" width="640" height="480">`,
    );
    expect(db.rows[0].content).toEqual({
      type: "doc",
      content: [{ type: "image", attrs: { src, width: 640, height: 480 } }],
    });
  });
});

describe("series on save", () => {
  it("sets a series name and order, trimmed", async () => {
    const db = fakePostsDb();
    await savePostRow(asClient(db.client), {
      ...input,
      series: "  동시성 제어 ",
      seriesOrder: 2,
    });
    expect(db.rows[0]).toMatchObject({
      series: "동시성 제어",
      series_order: 2,
    });
  });

  it("keeps the series when the caller leaves it out, and clears it with an empty name", async () => {
    const db = fakePostsDb([
      { id: "a", slug: "첫-글", series: "S", series_order: 1 },
    ]);
    await savePostRow(asClient(db.client), input, "a");
    expect(db.rows[0]).toMatchObject({ series: "S", series_order: 1 });
    await savePostRow(
      asClient(db.client),
      { ...input, series: " ", seriesOrder: null },
      "a",
    );
    expect(db.rows[0]).toMatchObject({ series: null, series_order: null });
  });

  it("rejects an order outside 1-999 and a name over 60 characters", async () => {
    const db = fakePostsDb();
    expect(
      await savePostRow(asClient(db.client), {
        ...input,
        series: "S",
        seriesOrder: 0,
      }),
    ).toEqual({
      ok: false,
      error: "시리즈 순서는 1~999 사이의 정수여야 합니다",
    });
    expect(
      await savePostRow(asClient(db.client), {
        ...input,
        series: "가".repeat(61),
      }),
    ).toEqual({ ok: false, error: "시리즈 이름은 60자 이하여야 합니다" });
  });
});

describe("publishPostRow", () => {
  it("publishes a draft and stamps published_at once", async () => {
    const db = fakePostsDb([{ id: "a", slug: "a", status: "draft" }]);
    expect(await publishPostRow(asClient(db.client), "a")).toEqual({
      ok: true,
    });
    const first = db.rows[0].published_at;
    expect(db.rows[0].status).toBe("published");
    expect(first).not.toBeNull();
    await publishPostRow(asClient(db.client), "a");
    expect(db.rows[0].published_at).toBe(first);
  });
});

describe("unpublishPostRow", () => {
  it("turns a published post back into a draft, keeping its first publish date", async () => {
    const db = fakePostsDb([
      {
        id: "a",
        slug: "a",
        status: "published",
        published_at: "2026-01-01T00:00:00Z",
      },
    ]);
    expect(await unpublishPostRow(asClient(db.client), "a")).toEqual({
      ok: true,
    });
    expect(db.rows[0].status).toBe("draft");
    expect(db.rows[0].published_at).toBe("2026-01-01T00:00:00Z");
  });

  it("refuses the About page", async () => {
    const db = fakePostsDb([{ id: "ab", slug: "about", status: "published" }]);
    expect(await unpublishPostRow(asClient(db.client), "ab")).toEqual({
      ok: false,
      error: "소개 페이지는 비공개로 바꿀 수 없습니다",
    });
    expect(db.rows[0].status).toBe("published");
  });
});

describe("deletePostRow", () => {
  it("deletes only when the typed title matches, ignoring surrounding spaces", async () => {
    const db = fakePostsDb([
      { id: "a", slug: "a", title: "첫 글" },
      { id: "b", slug: "b" },
    ]);
    expect(await deletePostRow(asClient(db.client), "a", "첫 글이")).toEqual({
      ok: false,
      error: "제목이 일치하지 않습니다",
    });
    expect(db.rows).toHaveLength(2);
    expect(await deletePostRow(asClient(db.client), "a", "  첫 글 ")).toEqual({
      ok: true,
      slug: "a",
    });
    expect(db.rows.map((r) => r.id)).toEqual(["b"]);
  });

  it("refuses the About page and missing posts", async () => {
    const db = fakePostsDb([{ id: "ab", slug: "about", title: "소개" }]);
    expect(
      await deletePostRow(asClient(db.client), "ab", "소개"),
    ).toMatchObject({ ok: false });
    expect(await deletePostRow(asClient(db.client), "nope", "x")).toEqual({
      ok: false,
      error: "글을 찾지 못했습니다",
    });
    expect(db.rows).toHaveLength(1);
  });
});

describe("saveAboutRow", () => {
  const about = {
    title: "소개",
    content: { type: "doc" },
    contentHtml: "<p>안녕하세요</p>",
  };

  it("creates the published about post when missing", async () => {
    const db = fakePostsDb();
    expect(await saveAboutRow(asClient(db.client), about)).toEqual({
      ok: true,
    });
    expect(db.rows[0]).toMatchObject({
      slug: "about",
      status: "published",
      tags: [],
    });
    expect(db.rows[0].published_at).not.toBeNull();
  });

  it("updates the existing about post", async () => {
    const db = fakePostsDb([
      { id: "x", slug: "about", status: "published", title: "old" },
    ]);
    await saveAboutRow(asClient(db.client), { ...about, title: "새 소개" });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].title).toBe("새 소개");
  });
});
