import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const { getPublishedPosts, getPublishedPost } = await import("./queries");

describe("post queries without Supabase configured", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("getPublishedPosts returns null instead of throwing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(await getPublishedPosts()).toBeNull();
  });

  it("getPublishedPost returns null instead of throwing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(await getPublishedPost("hello")).toBeNull();
  });
});
