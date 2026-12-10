import { describe, expect, it, vi } from "vitest";

vi.mock("@vercel/analytics/next", () => ({ Analytics: () => null }));
const { skipPrivatePages } = await import("./site-analytics");

const event = (path: string) => ({
  type: "pageview" as const,
  url: `https://kilian.sh${path}`,
});

describe("skipPrivatePages", () => {
  it("counts public pages", () => {
    expect(skipPrivatePages(event("/posts/a"))).toEqual(event("/posts/a"));
    expect(skipPrivatePages(event("/"))).toEqual(event("/"));
  });

  it("leaves out admin, previews, login and the sign-in callback", () => {
    for (const path of [
      "/admin",
      "/admin/posts/1/edit",
      "/preview/a",
      "/login?next=/",
      "/auth/callback?code=x",
    ]) {
      expect(skipPrivatePages(event(path))).toBeNull();
    }
  });
});
