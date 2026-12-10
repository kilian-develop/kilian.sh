import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PreviewResult } from "@/lib/posts/preview";
import type { Post } from "@/types/database";

const getPostForPreview = vi.fn<(slug: string) => Promise<PreviewResult>>();
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
const redirect = vi.fn((to: string) => {
  throw new Error(`NEXT_REDIRECT ${to}`);
});

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  redirect: (to: string) => redirect(to),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/app/admin/posts/actions", () => ({ publishPost: vi.fn() }));
vi.mock("@/lib/posts/preview", () => ({
  getPostForPreview: (slug: string) => getPostForPreview(slug),
}));

const { PreviewContent, metadata } = await import("./[slug]/page");

function post(extra: Partial<Post> = {}): Post {
  return {
    id: "1",
    slug: "초안 글",
    title: "초안 제목",
    content: {},
    content_html: "<p>초안 본문</p>",
    excerpt: null,
    cover_image: null,
    status: "draft",
    published_at: null,
    tags: ["Redis"],
    series: null,
    series_order: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...extra,
  };
}
const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

beforeEach(() => vi.clearAllMocks());

describe("draft preview", () => {
  it("renders a draft like a post, under a preview banner", async () => {
    getPostForPreview.mockResolvedValue({ status: "ok", post: post() });
    render(await PreviewContent(params(encodeURIComponent("초안 글"))));
    expect(getPostForPreview).toHaveBeenCalledWith("초안 글");
    expect(
      screen.getByRole("heading", { level: 1, name: "초안 제목" }),
    ).toBeInTheDocument();
    expect(screen.getByText("초안 본문")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Redis" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(
      "초안 미리보기 · 아직 공개되지 않은 글입니다",
    );
  });

  it("offers to edit or publish a draft right from the preview", async () => {
    getPostForPreview.mockResolvedValue({ status: "ok", post: post() });
    render(await PreviewContent(params("x")));
    expect(
      screen.getByRole("button", { name: "발행하기" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "수정하기" })).toHaveAttribute(
      "href",
      "/admin/posts/1/edit",
    );
  });

  it("links to the public page when the post is already published", async () => {
    getPostForPreview.mockResolvedValue({
      status: "ok",
      post: post({ status: "published", published_at: "2026-12-02T00:00:00Z" }),
    });
    render(await PreviewContent(params("x")));
    expect(screen.getByRole("note")).toHaveTextContent("공개된 글입니다");
    expect(
      screen.getByRole("link", { name: "공개 페이지 보기" }),
    ).toHaveAttribute("href", `/posts/${encodeURIComponent("초안 글")}`);
    expect(screen.queryByRole("button", { name: "발행하기" })).toBeNull();
  });

  it("sends visitors to log in and back", async () => {
    getPostForPreview.mockResolvedValue({ status: "login" });
    await expect(
      PreviewContent(params(encodeURIComponent("초안 글"))),
    ).rejects.toThrow(
      `NEXT_REDIRECT /login?next=${encodeURIComponent(`/preview/${encodeURIComponent("초안 글")}`)}`,
    );
  });

  it("is not found for non-admins and missing posts", async () => {
    getPostForPreview.mockResolvedValue({ status: "forbidden" });
    await expect(PreviewContent(params("x"))).rejects.toThrow("NEXT_NOT_FOUND");
    getPostForPreview.mockResolvedValue({ status: "missing" });
    await expect(PreviewContent(params("x"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is never indexed", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
