import { describe, expect, it } from "vitest";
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
