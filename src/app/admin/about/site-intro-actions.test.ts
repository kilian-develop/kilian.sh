import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn();
const updateTag = vi.fn();
const saveSiteIntroRow = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));
vi.mock("@/lib/site-settings", () => ({
  saveSiteIntroRow: (...a: unknown[]) => saveSiteIntroRow(...a),
}));

const { saveSiteIntro } = await import("./actions");

describe("saveSiteIntro", () => {
  beforeEach(() => {
    createClient.mockReset();
    updateTag.mockReset();
    saveSiteIntroRow.mockReset();
  });

  it("saves with the admin's session and refreshes cached pages", async () => {
    const client = {};
    createClient.mockResolvedValue(client);
    saveSiteIntroRow.mockResolvedValue({ ok: true });
    expect(await saveSiteIntro("새 소개")).toEqual({ ok: true });
    expect(saveSiteIntroRow).toHaveBeenCalledWith(client, "새 소개");
    expect(updateTag).toHaveBeenCalledWith("posts");
  });

  it("keeps the cache when saving fails", async () => {
    createClient.mockResolvedValue({});
    saveSiteIntroRow.mockResolvedValue({ ok: false, error: "x" });
    expect(await saveSiteIntro("새 소개")).toEqual({ ok: false, error: "x" });
    expect(updateTag).not.toHaveBeenCalled();
  });
});
