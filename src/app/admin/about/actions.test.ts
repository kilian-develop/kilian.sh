import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const update = vi.fn();
const createClient = vi.fn();
const updateTag = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { saveAbout } = await import("./actions");

const valid = {
  title: "소개",
  content: { type: "doc" },
  contentHtml: "<p>안녕하세요</p>",
};

/** Fake of from("posts"): select("id").eq("slug", …).maybeSingle(), insert(row), update(row).eq("id", id) */
function fakeClient(existingId: string | null) {
  insert.mockResolvedValue({ error: null });
  update.mockReturnValue({ eq: () => Promise.resolve({ error: null }) });
  const select = () => ({
    eq: () => ({
      maybeSingle: () =>
        Promise.resolve({
          data: existingId ? { id: existingId } : null,
          error: null,
        }),
    }),
  });
  return { from: vi.fn(() => ({ select, insert, update })) };
}

describe("saveAbout", () => {
  beforeEach(() => {
    insert.mockReset();
    update.mockReset();
    createClient.mockReset();
    updateTag.mockReset();
  });

  it("creates the published about post when none exists", async () => {
    createClient.mockResolvedValue(fakeClient(null));
    expect(await saveAbout(valid)).toEqual({ ok: true });
    expect(insert.mock.calls[0][0]).toMatchObject({
      slug: "about",
      title: "소개",
      status: "published",
      tags: [],
      content_html: valid.contentHtml,
    });
    expect(insert.mock.calls[0][0].published_at).toEqual(expect.any(String));
    expect(updateTag).toHaveBeenCalledWith("posts");
  });

  it("updates the existing about post", async () => {
    createClient.mockResolvedValue(fakeClient("about-1"));
    expect(await saveAbout(valid)).toEqual({ ok: true });
    expect(insert).not.toHaveBeenCalled();
    expect(update.mock.calls[0][0]).toMatchObject({ title: "소개" });
    expect(updateTag).toHaveBeenCalledWith("posts");
  });

  it("rejects an empty body", async () => {
    const result = await saveAbout({ ...valid, contentHtml: "<p></p>" });
    expect(result).toEqual({ ok: false, error: "본문을 입력하세요" });
    expect(createClient).not.toHaveBeenCalled();
  });
});
