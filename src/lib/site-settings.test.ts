import { beforeEach, describe, expect, it, vi } from "vitest";

const createPublicClient = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => createPublicClient(),
}));

const { getSiteIntro, saveSiteIntroRow, DEFAULT_SITE_INTRO } =
  await import("./site-settings");

/** Fake supabase client: reads resolve to `read`, updates to `write`. */
function fakeClient(
  read: { data: unknown; error: unknown },
  write: { data: unknown; error: unknown } = { data: [{ id: 1 }], error: null },
) {
  const updates: unknown[] = [];
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: () => Promise.resolve(read),
    update: (row: unknown) => {
      updates.push(row);
      return {
        eq: () => ({ select: () => Promise.resolve(write) }),
      };
    },
  };
  return { client: { from: () => builder }, updates };
}

describe("getSiteIntro", () => {
  beforeEach(() => createPublicClient.mockReset());

  it("reads the intro saved in the database", async () => {
    createPublicClient.mockReturnValue(
      fakeClient({ data: { intro: "새 소개" }, error: null }).client,
    );
    expect(await getSiteIntro()).toBe("새 소개");
  });

  it("falls back to the default when Supabase is not configured", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getSiteIntro()).toBe(DEFAULT_SITE_INTRO);
  });

  it("falls back to the default when the row or table is missing", async () => {
    createPublicClient.mockReturnValue(
      fakeClient({ data: null, error: { code: "42P01" } }).client,
    );
    expect(await getSiteIntro()).toBe(DEFAULT_SITE_INTRO);
  });
});

describe("saveSiteIntroRow", () => {
  it("saves the trimmed intro", async () => {
    const { client, updates } = fakeClient({ data: null, error: null });
    expect(await saveSiteIntroRow(client as never, "  새 소개  ")).toEqual({
      ok: true,
    });
    expect(updates).toEqual([{ intro: "새 소개" }]);
  });

  it("rejects a blank or too long intro", async () => {
    const { client, updates } = fakeClient({ data: null, error: null });
    expect(await saveSiteIntroRow(client as never, "  ")).toEqual({
      ok: false,
      error: "소개 문구를 입력하세요",
    });
    expect(await saveSiteIntroRow(client as never, "가".repeat(201))).toEqual({
      ok: false,
      error: "소개 문구는 200자 이하여야 합니다",
    });
    expect(updates).toEqual([]);
  });

  it("reports a failure when no row was changed", async () => {
    const { client } = fakeClient(
      { data: null, error: null },
      { data: [], error: null },
    );
    expect(await saveSiteIntroRow(client as never, "새 소개")).toEqual({
      ok: false,
      error: "소개 문구를 저장하지 못했습니다",
    });
  });
});
