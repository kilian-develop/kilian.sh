import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PostSummary } from "@/lib/posts/queries";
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
  it("shows only the given site intro, without a post count", () => {
    render(
      <PostIndex
        result={{ status: "ok", posts: [post] }}
        activeTag={null}
        intro="저장된 소개"
      />,
    );
    expect(screen.getByText("저장된 소개").textContent).toBe("저장된 소개");
    expect(screen.queryByText(/편을 썼습니다/)).toBeNull();
  });
});
