import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PostToc } from "./post-toc";

const items = [
  { id: "a", text: "A", level: 2 as const },
  { id: "b", text: "B", level: 2 as const },
  { id: "c", text: "C", level: 3 as const },
];

function headingsAt(tops: Record<string, number>) {
  for (const [id, top] of Object.entries(tops)) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("h2");
      el.id = id;
      document.body.appendChild(el);
    }
    el.getBoundingClientRect = () => ({ top }) as DOMRect;
  }
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("PostToc", () => {
  it("marks the last heading above the top fifth of the screen, even after a jump", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    window.innerHeight = 1000;
    headingsAt({ a: 100, b: 900, c: 1500 });
    render(<PostToc items={items} />);
    expect(screen.getByRole("link", { name: "A" })).toHaveAttribute(
      "aria-current",
      "location",
    );

    headingsAt({ a: -3000, b: -1200, c: 150 });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(screen.getByRole("link", { name: "C" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    expect(screen.getByRole("link", { name: "A" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("indents h3 sections", () => {
    render(<PostToc items={items} />);
    expect(screen.getByRole("link", { name: "C" })).toHaveClass("pl-7");
    expect(screen.getByRole("link", { name: "A" })).toHaveClass("pl-4");
  });
});
