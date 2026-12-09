import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DraftSummary } from "@/lib/posts/preview";

const getDraftSummaries = vi.fn<() => Promise<DraftSummary[]>>();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/posts/preview", () => ({
  getDraftSummaries: () => getDraftSummaries(),
}));

const { default: AdminHomePage } = await import("./page");

describe("admin dashboard", () => {
  // Runs first: Base UI reports each warning only once per process.
  it("renders the link buttons without Base UI button warnings", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getDraftSummaries.mockResolvedValue([]);
    render(await AdminHomePage());
    expect(screen.getByText("새 글 쓰기").closest("a")).toHaveAttribute(
      "href",
      "/admin/posts/new",
    );
    expect(
      error.mock.calls.some((c) => String(c[0]).includes("nativeButton")),
    ).toBe(false);
    error.mockRestore();
  });

  it("lists drafts with preview links", async () => {
    getDraftSummaries.mockResolvedValue([
      { slug: "a b", title: "초안 A", updated_at: "2026-12-09T00:00:00Z" },
    ]);
    render(await AdminHomePage());
    expect(screen.getByRole("link", { name: "초안 A" })).toHaveAttribute(
      "href",
      `/preview/${encodeURIComponent("a b")}`,
    );
    expect(screen.queryByText(/다음 단계에서/)).toBeNull();
  });

  it("says so when there are no drafts", async () => {
    getDraftSummaries.mockResolvedValue([]);
    render(await AdminHomePage());
    expect(screen.getByText("초안이 없습니다.")).toBeInTheDocument();
  });
});
