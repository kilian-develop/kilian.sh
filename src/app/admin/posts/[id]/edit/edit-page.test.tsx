import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const getPostForEdit = vi.fn();
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => notFound() }));
vi.mock("@/lib/posts/preview", () => ({
  getPostForEdit: (id: string) => getPostForEdit(id),
}));
vi.mock("../../new/post-form", () => ({
  PostForm: ({
    initial,
  }: {
    initial: { id: string; title: string; status: string };
  }) => (
    <div data-testid="form" data-id={initial.id} data-status={initial.status}>
      {initial.title}
    </div>
  ),
}));
vi.mock("../../post-danger-zone", () => ({
  PostDangerZone: ({ id }: { id: string }) => (
    <div data-testid="danger" data-id={id} />
  ),
}));

const { default: EditPostPage } = await import("./page");
const params = (id: string) => Promise.resolve({ id });

describe("edit post page", () => {
  it("opens the post in the form with the unpublish/delete area, and links to it", async () => {
    getPostForEdit.mockResolvedValue({
      id: "p1",
      title: "첫 글",
      slug: "첫-글",
      tags: ["Spring"],
      content: { type: "doc" },
      content_html: "<p>x</p>",
      status: "published",
    });
    render(await EditPostPage({ params: params("p1") }));
    expect(getPostForEdit).toHaveBeenCalledWith("p1");
    expect(screen.getByTestId("form")).toHaveAttribute(
      "data-status",
      "published",
    );
    expect(screen.getByTestId("danger")).toHaveAttribute("data-id", "p1");
    expect(screen.getByRole("link", { name: "글 보기" })).toHaveAttribute(
      "href",
      `/posts/${encodeURIComponent("첫-글")}`,
    );
  });

  it("links a draft to its preview", async () => {
    getPostForEdit.mockResolvedValue({
      id: "p2",
      title: "초안",
      slug: "d",
      tags: [],
      content: {},
      content_html: "",
      status: "draft",
    });
    render(await EditPostPage({ params: params("p2") }));
    expect(screen.getByRole("link", { name: "미리보기" })).toHaveAttribute(
      "href",
      "/preview/d",
    );
  });

  it("is not found for an unknown id", async () => {
    getPostForEdit.mockResolvedValue(null);
    await expect(EditPostPage({ params: params("x") })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});
