import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const update = vi.fn();
const eq = vi.fn();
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

/** Fake of supabase.from("posts").insert(row).select("id").single() and .update(row).eq("id", id)... */
function fakeClient(result: {
  error: { code: string; message: string } | null;
  id?: string;
  existingTags?: string[][];
}) {
  const resolved = Promise.resolve({
    data: result.error ? null : { id: result.id ?? "new-id" },
    error: result.error,
  });
  const single = () => ({ single: () => resolved });
  insert.mockReturnValue({ select: single });
  eq.mockReturnValue({
    select: single,
    is: () => Promise.resolve({ error: null }),
  });
  update.mockReturnValue({ eq });
  const select = () =>
    Promise.resolve({
      data: (result.existingTags ?? []).map((tags) => ({ tags })),
      error: null,
    });
  return { from: vi.fn(() => ({ insert, update, select })) };
}

describe("savePost", () => {
  beforeEach(() => {
    insert.mockReset();
    update.mockReset();
    eq.mockReset();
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
    expect(await savePost(valid)).toEqual({
      ok: true,
      slug: "첫-글",
      id: "new-id",
    });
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

  it("updates the existing row when an id is given, instead of inserting again", async () => {
    createClient.mockResolvedValue(fakeClient({ error: null, id: "draft-1" }));
    const result = await savePost({ ...valid, status: "published" }, "draft-1");
    expect(result).toEqual({ ok: true, slug: "첫-글", id: "draft-1" });
    expect(insert).not.toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith("id", "draft-1");
    expect(update.mock.calls[0][0]).toMatchObject({ status: "published" });
  });

  it("builds the excerpt from text, decoding HTML entities", async () => {
    createClient.mockResolvedValue(fakeClient({ error: null }));
    await savePost({
      ...valid,
      contentHtml: "<p>Tom &amp; Jerry &lt;3&nbsp;fin</p>",
    });
    expect(insert.mock.calls[0][0].excerpt).toBe("Tom & Jerry <3 fin");
  });

  it("stores tags using the spelling already used by other posts", async () => {
    createClient.mockResolvedValue(
      fakeClient({ error: null, existingTags: [["Spring", "Kafka"]] }),
    );
    await savePost({ ...valid, tags: ["spring", "Redis"] });
    expect(insert.mock.calls[0][0].tags).toEqual(["Spring", "Redis"]);
  });
});
