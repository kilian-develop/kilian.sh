import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const createClient = vi.fn();
const updateTag = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { savePost } = await import("./actions");

const valid = {
  title: "첫 글",
  slug: "첫-글",
  content: { type: "doc" },
  contentHtml: "<p>안녕하세요 첫 글입니다</p>",
  status: "published" as const,
};

function fakeClient(result: {
  error: { code: string; message: string } | null;
}) {
  insert.mockReturnValue(Promise.resolve(result));
  return { from: vi.fn(() => ({ insert })) };
}

describe("savePost", () => {
  beforeEach(() => {
    insert.mockReset();
    createClient.mockReset();
    updateTag.mockReset();
  });

  it("rejects invalid input without touching Supabase", async () => {
    const result = await savePost({ ...valid, title: "" });
    expect(result.ok).toBe(false);
    expect(createClient).not.toHaveBeenCalled();
  });

  it("reports when Supabase is not configured", async () => {
    createClient.mockResolvedValue(null);
    expect(await savePost(valid)).toEqual({
      ok: false,
      error: "Supabase 설정이 필요합니다",
    });
  });

  it("stores html, excerpt and published_at for a published post", async () => {
    createClient.mockResolvedValue(fakeClient({ error: null }));
    expect(await savePost(valid)).toEqual({ ok: true, slug: "첫-글" });
    const row = insert.mock.calls[0][0];
    expect(row).toMatchObject({
      slug: "첫-글",
      title: "첫 글",
      content_html: valid.contentHtml,
      excerpt: "안녕하세요 첫 글입니다",
      status: "published",
    });
    expect(row.published_at).toEqual(expect.any(String));
  });

  it("expires the cached post list after saving", async () => {
    createClient.mockResolvedValue(fakeClient({ error: null }));
    await savePost(valid);
    expect(updateTag).toHaveBeenCalledWith("posts");
  });

  it("does not expire the cache when saving fails", async () => {
    createClient.mockResolvedValue(
      fakeClient({ error: { code: "23505", message: "dup" } }),
    );
    await savePost(valid);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("leaves published_at empty for drafts", async () => {
    createClient.mockResolvedValue(fakeClient({ error: null }));
    await savePost({ ...valid, status: "draft" });
    expect(insert.mock.calls[0][0].published_at).toBeNull();
  });

  it("explains a duplicate slug", async () => {
    createClient.mockResolvedValue(
      fakeClient({ error: { code: "23505", message: "dup" } }),
    );
    expect(await savePost(valid)).toEqual({
      ok: false,
      error: "이미 사용 중인 주소입니다",
    });
  });
});
