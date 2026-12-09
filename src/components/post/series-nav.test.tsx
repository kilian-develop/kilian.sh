import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { SeriesNavView } = await import("./series-nav");

const posts = [
  {
    slug: "one",
    title: "1편 제목",
    series_order: 1,
    published_at: "2026-01-01T00:00:00Z",
  },
  {
    slug: "둘",
    title: "2편 제목",
    series_order: 2,
    published_at: "2026-01-02T00:00:00Z",
  },
  {
    slug: "three",
    title: "3편 제목",
    series_order: 3,
    published_at: "2026-01-03T00:00:00Z",
  },
];

describe("SeriesNavView", () => {
  it("names the series, says where this post is, and links the other parts", () => {
    render(<SeriesNavView name="동시성 제어" posts={posts} current="둘" />);
    const nav = screen.getByRole("navigation", { name: "동시성 제어 시리즈" });
    expect(nav).toHaveTextContent("2/3");
    expect(screen.getByText("2편 제목")).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("link", { name: "2편 제목" })).toBeNull();
    expect(screen.getByRole("link", { name: "1편 제목" })).toHaveAttribute(
      "href",
      "/posts/one",
    );
    expect(screen.getByRole("link", { name: "3편 제목" })).toHaveAttribute(
      "href",
      "/posts/three",
    );
  });

  it("shows nothing when this post is not among the published parts", () => {
    const { container } = render(
      <SeriesNavView name="S" posts={posts} current="nope" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
