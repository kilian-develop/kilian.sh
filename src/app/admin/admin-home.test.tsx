import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminPostSummary } from "@/lib/posts/preview";

const getAdminPostSummaries = vi.fn<() => Promise<AdminPostSummary[]>>();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/posts/preview", () => ({
  getAdminPostSummaries: () => getAdminPostSummaries(),
}));

const { default: AdminHomePage } = await import("./page");

describe("admin dashboard", () => {
  // Runs first: Base UI reports each warning only once per process.
  it("renders the link buttons without Base UI button warnings", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getAdminPostSummaries.mockResolvedValue([]);
    render(await AdminHomePage());
    expect(screen.getByText("새 글 쓰기").closest("a")).toHaveAttribute(
      "href",
      "/admin/posts/new",
    );
    expect(screen.getByText("댓글 관리").closest("a")).toHaveAttribute(
      "href",
      "/admin/comments",
    );
    expect(
      error.mock.calls.some((c) => String(c[0]).includes("nativeButton")),
    ).toBe(false);
    error.mockRestore();
  });

  it("lists every post with its state, an edit link and where to read it", async () => {
    getAdminPostSummaries.mockResolvedValue([
      {
        id: "d1",
        slug: "a b",
        title: "초안 A",
        status: "draft",
        updated_at: "2026-12-09T00:00:00Z",
      },
      {
        id: "p1",
        slug: "pub",
        title: "공개 B",
        status: "published",
        updated_at: "2026-12-08T00:00:00Z",
      },
    ]);
    render(await AdminHomePage());
    expect(screen.getByRole("link", { name: "초안 A" })).toHaveAttribute(
      "href",
      "/admin/posts/d1/edit",
    );
    expect(
      screen.getByRole("link", { name: "초안 A 미리보기" }),
    ).toHaveAttribute("href", `/preview/${encodeURIComponent("a b")}`);
    expect(screen.getByRole("link", { name: "공개 B 보기" })).toHaveAttribute(
      "href",
      "/posts/pub",
    );
    expect(screen.getByText("초안")).toBeInTheDocument();
    expect(screen.getByText("공개")).toBeInTheDocument();
  });

  it("says so when there are no posts", async () => {
    getAdminPostSummaries.mockResolvedValue([]);
    render(await AdminHomePage());
    expect(screen.getByText("아직 글이 없습니다.")).toBeInTheDocument();
  });
});
