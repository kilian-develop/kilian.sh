import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePostsDb } from "@/test/fake-posts-db";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
let db = fakePostsDb();
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => db.client,
}));

const { getSeriesPosts, orderSeries } = await import("./series");

const p = (slug: string, order: number | null, published: string) => ({
  slug,
  title: slug.toUpperCase(),
  series_order: order,
  published_at: published,
});

describe("orderSeries", () => {
  it("puts numbered posts first by number, then the rest by publish date", () => {
    const sorted = orderSeries([
      p("late", null, "2026-03-01T00:00:00Z"),
      p("two", 2, "2026-01-01T00:00:00Z"),
      p("early", null, "2026-02-01T00:00:00Z"),
      p("one", 1, "2026-04-01T00:00:00Z"),
    ]);
    expect(sorted.map((x) => x.slug)).toEqual(["one", "two", "early", "late"]);
  });
});

describe("getSeriesPosts", () => {
  beforeEach(() => {
    db = fakePostsDb([
      {
        slug: "b",
        title: "B",
        series: "S",
        series_order: 2,
        status: "published",
        published_at: "2026-01-02T00:00:00Z",
      },
      {
        slug: "a",
        title: "A",
        series: "S",
        series_order: 1,
        status: "published",
        published_at: "2026-01-03T00:00:00Z",
      },
      {
        slug: "draft",
        title: "D",
        series: "S",
        series_order: 3,
        status: "draft",
      },
      {
        slug: "other",
        title: "O",
        series: "T",
        status: "published",
        published_at: "2026-01-01T00:00:00Z",
      },
    ]);
  });

  it("returns the series' published posts in order", async () => {
    expect((await getSeriesPosts("S")).map((x) => x.slug)).toEqual(["a", "b"]);
  });
});
