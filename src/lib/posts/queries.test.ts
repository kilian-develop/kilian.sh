import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cacheLife = vi.fn();
const createPublicClient = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: (p: string) => cacheLife(p),
}));
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => createPublicClient(),
}));

const { getPublishedPosts, getPublishedPost, getAboutPost, searchPosts } =
  await import("./queries");
const { buildSearchFilter } = await import("./search");

/** Chainable fake of the supabase query builder that resolves to `result`. */
const calls: [string, unknown[]][] = [];
function fakeClient(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "eq", "neq", "or", "order"])
    builder[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return builder;
    };
  builder.maybeSingle = () => Promise.resolve(result);
  builder.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(result).then(resolve);
  return { from: () => builder };
}

describe("getPublishedPosts", () => {
  beforeEach(() => {
    cacheLife.mockReset();
    createPublicClient.mockReset();
    calls.length = 0;
  });
  afterEach(() => vi.restoreAllMocks());

  it("leaves the About page out of the list", async () => {
    createPublicClient.mockReturnValue(fakeClient({ data: [], error: null }));
    await getPublishedPosts();
    expect(calls).toContainEqual(["neq", ["slug", "about"]]);
  });

  it("reports unconfigured instead of throwing when Supabase is not set up", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getPublishedPosts()).toEqual({ status: "unconfigured" });
  });

  it("returns posts and caches them for hours", async () => {
    const posts = [
      { slug: "a", title: "A", excerpt: null, published_at: null },
    ];
    createPublicClient.mockReturnValue(
      fakeClient({ data: posts, error: null }),
    );
    expect(await getPublishedPosts()).toEqual({ status: "ok", posts });
    expect(cacheLife).toHaveBeenCalledWith("hours");
  });

  it("reports an error instead of throwing, and caches it only briefly", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createPublicClient.mockReturnValue(
      fakeClient({
        data: null,
        error: { message: 'relation "posts" does not exist' },
      }),
    );
    expect(await getPublishedPosts()).toEqual({ status: "error" });
    expect(cacheLife).toHaveBeenCalledWith("minutes");
    expect(cacheLife).not.toHaveBeenCalledWith("hours");
  });
});

describe("getPublishedPost", () => {
  it("leaves the editor's document JSON out of the cached post", async () => {
    calls.length = 0;
    createPublicClient.mockReturnValue(fakeClient({ data: null, error: null }));
    await getPublishedPost("a");
    const [, [columns]] = calls.find(([m]) => m === "select")!;
    const list = String(columns)
      .split(",")
      .map((c) => c.trim());
    expect(list).toContain("content_html");
    expect(list).not.toContain("content");
    expect(list).not.toContain("*");
  });

  it("returns null instead of throwing when Supabase is not set up", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getPublishedPost("hello")).toBeNull();
  });
});

describe("getPublishedPost about", () => {
  it("never serves the About page as a post", async () => {
    createPublicClient.mockReset();
    expect(await getPublishedPost("about")).toBeNull();
    expect(createPublicClient).not.toHaveBeenCalled();
  });
});

describe("getAboutPost", () => {
  it("reads the published about post", async () => {
    calls.length = 0;
    const about = { slug: "about", title: "소개" };
    createPublicClient.mockReturnValue(
      fakeClient({ data: about, error: null }),
    );
    expect(await getAboutPost()).toEqual(about);
    expect(calls).toContainEqual(["eq", ["slug", "about"]]);
  });

  it("returns null when Supabase is not set up", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getAboutPost()).toBeNull();
  });
});

describe("searchPosts", () => {
  beforeEach(() => {
    createPublicClient.mockReset();
    calls.length = 0;
  });

  it("returns no results for a blank query without querying", async () => {
    expect(await searchPosts("   ")).toEqual({ status: "ok", posts: [] });
    expect(createPublicClient).not.toHaveBeenCalled();
  });

  it("filters title and excerpt with the escaped pattern, excluding About", async () => {
    createPublicClient.mockReturnValue(fakeClient({ data: [], error: null }));
    await searchPosts("a,b");
    expect(calls).toContainEqual(["or", [buildSearchFilter("a,b")]]);
    expect(calls).toContainEqual(["neq", ["slug", "about"]]);
    expect(calls).toContainEqual(["eq", ["status", "published"]]);
  });

  it("reports unconfigured when Supabase is not set up", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await searchPosts("redis")).toEqual({ status: "unconfigured" });
  });
});
