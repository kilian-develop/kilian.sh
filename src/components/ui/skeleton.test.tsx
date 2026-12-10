import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListSkeleton, PostSkeleton } from "./skeleton";

describe("skeletons", () => {
  it("tell assistive tech that something is loading, with placeholder blocks", () => {
    const { container } = render(<ListSkeleton rows={4} />);
    expect(screen.getByRole("status")).toHaveAccessibleName("불러오는 중");
    expect(
      container.querySelectorAll("[data-skeleton]").length,
    ).toBeGreaterThanOrEqual(4);
  });

  it("sketches a post: title, meta and body lines", () => {
    const { container } = render(<PostSkeleton />);
    expect(screen.getByRole("status")).toHaveAccessibleName("불러오는 중");
    expect(
      container.querySelectorAll("[data-skeleton]").length,
    ).toBeGreaterThan(5);
  });
});
