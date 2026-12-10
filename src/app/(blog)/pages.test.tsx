import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostSummary, PostsResult } from "@/lib/posts/queries";
import type { Post } from "@/types/database";

const getPublishedPosts = vi.fn<() => Promise<PostsResult>>();
const getPublishedPost = vi.fn<(slug: string) => Promise<Post | null>>();
const getAboutPost = vi.fn<() => Promise<Post | null>>();
const searchPosts = vi.fn<(q: string) => Promise<PostsResult>>();
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("server-only", () => ({}));
vi.mock("@/components/post/series-nav", () => ({
  SeriesNav: ({ name, current }: { name: string; current: string }) => (
    <div data-testid="series" data-name={name} data-current={current} />
  ),
}));
// The comments section is an async server component with its own tests.
vi.mock("@/components/comments/comments-section", () => ({
  CommentsSection: ({ postId }: { postId: string }) => (
    <div data-testid="comments" data-post={postId} />
  ),
}));
vi.mock("@/lib/site-settings", () => ({
  getSiteIntro: async () => "저장된 소개",
}));
vi.mock("next/navigation", () => ({ notFound: () => notFound() }));
vi.mock("@/lib/posts/queries", () => ({
  getPublishedPosts: () => getPublishedPosts(),
  getPublishedPost: (slug: string) => getPublishedPost(slug),
  getAboutPost: () => getAboutPost(),
  searchPosts: (q: string) => searchPosts(q),
}));

const { default: HomePage } = await import("./page");
const { default: TopicPage } = await import("./topics/[tag]/page");
const { default: PostPage } = await import("./posts/[slug]/page");
const { default: AboutPage } = await import("./about/page");
const { default: ArchivePage } = await import("./archive/page");
const { SearchResults } = await import("./search/page");

function summary(slug: string, date: string, tags: string[]): PostSummary {
  return {
    slug,
    title: `T-${slug}`,
    excerpt: null,
    published_at: date,
    updated_at: date,
    tags,
  };
}
function full(s: PostSummary): Post {
  return {
    ...s,
    id: s.slug,
    content: {},
    content_html: "<p>본문</p>",
    cover_image: null,
    status: "published",
    series: null,
    series_order: null,
    created_at: s.published_at!,
    updated_at: s.published_at!,
  };
}
const n3 = summary("n3", "2026-01-01T00:00:00Z", ["Spring"]);
const n2 = summary("n2", "2025-12-10T00:00:00Z", ["Kafka"]);
const n1 = summary("n1", "2025-12-03T00:00:00Z", ["Spring", "C#"]);
const ok = (posts: PostSummary[]): PostsResult => ({ status: "ok", posts });
const params = <T,>(value: T) => Promise.resolve(value);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("home", () => {
  it("shows an empty state and no tabs when nothing is published", async () => {
    getPublishedPosts.mockResolvedValue(ok([]));
    render(await HomePage());
    expect(screen.getByText("아직 발행된 글이 없습니다.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "주제" })).toBeNull();
  });

  it("shows topic tabs with counts linking to topic pages", async () => {
    getPublishedPosts.mockResolvedValue(ok([n3, n2, n1]));
    render(await HomePage());
    const tabs = screen.getByRole("navigation", { name: "주제" });
    expect(within(tabs).getByRole("link", { name: "전체 3" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(tabs).getByRole("link", { name: "Spring 2" }),
    ).toHaveAttribute("href", "/topics/Spring");
    expect(within(tabs).getByRole("link", { name: "C# 1" })).toHaveAttribute(
      "href",
      "/topics/C%23",
    );
  });
});

describe("topic page", () => {
  it("lists only posts with the decoded tag", async () => {
    getPublishedPosts.mockResolvedValue(ok([n3, n2, n1]));
    render(await TopicPage({ params: params({ tag: "C%23" }) }));
    expect(screen.getByRole("link", { name: "T-n1" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "T-n3" })).toBeNull();
  });

  it("is not found for an unused tag", async () => {
    getPublishedPosts.mockResolvedValue(ok([n3]));
    await expect(
      TopicPage({ params: params({ tag: "nope" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("post page", () => {
  it("links older and newer posts within the first tag", async () => {
    getPublishedPosts.mockResolvedValue(ok([n3, n2, n1]));
    getPublishedPost.mockResolvedValue(full(n1));
    render(await PostPage({ params: params({ slug: "n1" }) }));
    expect(screen.getByText("Spring의 다음 글")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /T-n3/ })).toHaveAttribute(
      "href",
      "/posts/n3",
    );
    expect(screen.queryByText("Spring의 이전 글")).toBeNull();
  });

  it("shows the series box only for a post in a series", async () => {
    getPublishedPosts.mockResolvedValue(ok([n1]));
    getPublishedPost.mockResolvedValue(full(n1));
    const { unmount } = render(
      await PostPage({ params: params({ slug: "n1" }) }),
    );
    expect(screen.queryByTestId("series")).toBeNull();
    unmount();
    getPublishedPost.mockResolvedValue({ ...full(n1), series: "동시성 제어" });
    render(await PostPage({ params: params({ slug: "n1" }) }));
    expect(screen.getByTestId("series")).toHaveAttribute(
      "data-name",
      "동시성 제어",
    );
    expect(screen.getByTestId("series")).toHaveAttribute("data-current", "n1");
  });

  it("puts the post's comments under it", async () => {
    getPublishedPosts.mockResolvedValue(ok([n1]));
    getPublishedPost.mockResolvedValue(full(n1));
    render(await PostPage({ params: params({ slug: "n1" }) }));
    expect(screen.getByTestId("comments")).toHaveAttribute(
      "data-post",
      full(n1).id,
    );
  });

  it("is not found for a missing post", async () => {
    getPublishedPosts.mockResolvedValue(ok([]));
    getPublishedPost.mockResolvedValue(null);
    await expect(PostPage({ params: params({ slug: "x" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});

describe("about page", () => {
  it("shows a placeholder when the About page is not written yet", async () => {
    getAboutPost.mockResolvedValue(null);
    render(await AboutPage());
    expect(screen.getByText("소개 글을 준비 중입니다.")).toBeInTheDocument();
  });
});

describe("archive page", () => {
  it("groups posts by year, newest year first", async () => {
    getPublishedPosts.mockResolvedValue(ok([n3, n2, n1]));
    render(await ArchivePage());
    const years = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(years).toEqual(["2026", "2025"]);
  });
});

describe("search results", () => {
  it("says when nothing matched", async () => {
    searchPosts.mockResolvedValue(ok([]));
    render(await SearchResults({ searchParams: params({ q: "redis" }) }));
    expect(
      screen.getByText("'redis'에 대한 글이 없습니다."),
    ).toBeInTheDocument();
  });

  it("asks for a query when there is none", async () => {
    render(await SearchResults({ searchParams: params({}) }));
    expect(
      screen.getByText("제목이나 요약에 들어간 단어로 글을 찾습니다."),
    ).toBeInTheDocument();
    expect(searchPosts).not.toHaveBeenCalled();
  });
});

describe("SEO metadata", () => {
  it("marks the search page noindex", async () => {
    const { metadata } = await import("./search/page");
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it("gives a post a canonical url and article open graph", async () => {
    const { generateMetadata } = await import("./posts/[slug]/page");
    getPublishedPost.mockResolvedValue(
      full(summary("첫 글", "2025-12-03T00:00:00Z", ["Java"])),
    );
    const m = await generateMetadata({
      params: Promise.resolve({ slug: encodeURIComponent("첫 글") }),
    } as never);
    expect(m.alternates?.canonical).toBe(
      `/posts/${encodeURIComponent("첫 글")}`,
    );
    expect(m.openGraph).toMatchObject({
      type: "article",
      tags: ["Java"],
      images: [`/og/posts/${encodeURIComponent("첫 글")}`],
    });
  });
});
