import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/theme-toggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/account/account-menu", () => ({
  AccountMenu: () => <a href="/login">로그인</a>,
}));
const { SiteHeader } = await import("./site-header");

describe("SiteHeader", () => {
  it("links the site name home and lists archive, search and about", () => {
    render(<SiteHeader />);
    const href = (name: string) =>
      screen.getByRole("link", { name }).getAttribute("href");
    expect(href("kilian.sh")).toBe("/");
    expect(href("글 목록")).toBe("/archive");
    expect(href("검색")).toBe("/search");
    expect(href("소개")).toBe("/about");
    expect(href("로그인")).toBe("/login");
  });

  it("gives each menu link a touch target of at least 44px", () => {
    render(<SiteHeader />);
    for (const name of ["글 목록", "검색", "소개"]) {
      expect(screen.getByRole("link", { name }).className).toContain("py-2.5");
    }
  });
});
