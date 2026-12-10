import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/proxy", () => ({ updateSession: vi.fn() }));
const { config } = await import("./proxy");
const runs = (path: string) =>
  unstable_doesMiddlewareMatch({ config, url: `https://kilian.sh${path}` });

describe("proxy matcher", () => {
  it.each([
    "/",
    "/posts/a",
    "/admin",
    "/preview/a",
    "/login",
    "/auth/callback",
  ])("refreshes the session on pages (%s)", (path) =>
    expect(runs(path)).toBe(true),
  );

  it.each([
    "/feed.xml",
    "/sitemap.xml",
    "/robots.txt",
    "/opengraph-image",
    "/og/posts/a",
    "/api/revalidate",
    "/icon.png",
  ])("skips machine-read files that never use the session (%s)", (path) =>
    expect(runs(path)).toBe(false),
  );
});
