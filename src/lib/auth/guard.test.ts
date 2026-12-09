import { describe, expect, it } from "vitest";
import { resolveAdminRedirect, safeRedirectPath } from "./guard";

describe("resolveAdminRedirect", () => {
  it("sends a logged-out visitor of /admin to login with next param", () => {
    expect(resolveAdminRedirect("/admin", false)).toBe("/login?next=%2Fadmin");
  });

  it("lets a logged-in user into nested admin pages", () => {
    expect(resolveAdminRedirect("/admin/posts/new", true)).toBeNull();
  });

  it("does not guard public pages", () => {
    expect(resolveAdminRedirect("/", false)).toBeNull();
  });

  it("does not guard paths that merely start with the letters admin", () => {
    expect(resolveAdminRedirect("/administrator", false)).toBeNull();
  });

  it("guards draft previews too", () => {
    expect(resolveAdminRedirect("/preview/a", false)).toBe(
      "/login?next=%2Fpreview%2Fa",
    );
    expect(resolveAdminRedirect("/preview/a", true)).toBeNull();
    expect(resolveAdminRedirect("/previews", false)).toBeNull();
  });

  it("guards nested admin pages for logged-out visitors", () => {
    expect(resolveAdminRedirect("/admin/posts/new", false)).toBe(
      "/login?next=%2Fadmin%2Fposts%2Fnew",
    );
  });
});

describe("safeRedirectPath", () => {
  it("keeps an internal path", () => {
    expect(safeRedirectPath("/admin/posts/new")).toBe("/admin/posts/new");
  });

  it("falls back to /admin for protocol-relative URLs", () => {
    expect(safeRedirectPath("//evil.example.com")).toBe("/admin");
  });

  it("falls back to /admin for absolute URLs", () => {
    expect(safeRedirectPath("https://evil.example.com")).toBe("/admin");
  });

  it("falls back to /admin for backslash tricks", () => {
    expect(safeRedirectPath("/\\evil.example.com")).toBe("/admin");
  });

  it("falls back to /admin for a tab-smuggled protocol-relative URL", () => {
    expect(safeRedirectPath("/\t/evil.example.com")).toBe("/admin");
  });

  it("falls back to /admin for newline-smuggled URLs", () => {
    expect(safeRedirectPath("/\n/evil.example.com")).toBe("/admin");
    expect(safeRedirectPath("/\r/evil.example.com")).toBe("/admin");
  });

  it("keeps the query string of an internal path", () => {
    expect(safeRedirectPath("/admin/posts?tab=draft")).toBe(
      "/admin/posts?tab=draft",
    );
  });

  it("falls back to /admin when missing", () => {
    expect(safeRedirectPath(null)).toBe("/admin");
  });
});
