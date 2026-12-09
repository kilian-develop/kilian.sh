import { afterEach, describe, expect, it, vi } from "vitest";
import { fakePostsDb } from "@/test/fake-posts-db";
import {
  publishPostRow,
  saveAboutRow,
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
    vi.stubGlobal("fetch", vi.fn(async () => new Response(header)));
    const src = "https://proj.supabase.co/storage/v1/object/public/post-images/a.png";
    const db = fakePostsDb();
    await savePostRow(asClient(db.client), {
      ...input,
      content: { type: "doc", content: [{ type: "image", attrs: { src } }] },
      contentHtml: `<img src="${src}">`,
    });
    expect(db.rows[0].content_html).toBe(`<img src="${src}" width="640" height="480">`);
    expect(db.rows[0].content).toEqual({
      type: "doc",
      content: [{ type: "image", attrs: { src, width: 640, height: 480 } }],
    });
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
