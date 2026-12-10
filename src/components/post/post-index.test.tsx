import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PostSummary } from "@/lib/posts/queries";
import { SITE_INTRO } from "@/lib/site";
import { PostIndex } from "./post-index";

const post = {
  id: "1",
  slug: "a",
  title: "첫 글",
  excerpt: null,
  published_at: "2025-12-03T00:00:00Z",
  tags: [],
} as unknown as PostSummary;

describe("PostIndex intro", () => {
  it("shows only the site intro, without a post count", () => {
    render(
      <PostIndex result={{ status: "ok", posts: [post] }} activeTag={null} />,
    );
    expect(screen.getByText(SITE_INTRO).textContent).toBe(SITE_INTRO);
    expect(screen.queryByText(/편을 썼습니다/)).toBeNull();
  });
});
