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

const { getPublishedPosts, getPublishedPost } = await import("./queries");

/** Chainable fake of the supabase query builder that resolves to `result`. */
function fakeClient(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order"]) builder[m] = () => builder;
  builder.maybeSingle = () => Promise.resolve(result);
  builder.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(result).then(resolve);
  return { from: () => builder };
}

describe("getPublishedPosts", () => {
  beforeEach(() => {
    cacheLife.mockReset();
    createPublicClient.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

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
  it("returns null instead of throwing when Supabase is not set up", async () => {
    createPublicClient.mockReturnValue(null);
    expect(await getPublishedPost("hello")).toBeNull();
  });
});
