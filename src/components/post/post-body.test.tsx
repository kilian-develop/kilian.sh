import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PostBody } from "./post-body";

describe("PostBody", () => {
  it("copies the code of the clicked block and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <PostBody
        html={'<pre><code class="language-java">int a = 1;\n</code></pre>'}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenCalledWith("int a = 1;\n");
    expect(
      await screen.findByRole("button", { name: "복사됨" }),
    ).toBeInTheDocument();
  });

  it("renders sidenotes from footnotes", () => {
    const { container } = render(
      <PostBody
        html={'<p>a<span data-footnote="" data-text="note"></span></p>'}
      />,
    );
    expect(container.querySelector(".sidenotes")?.textContent).toBe("1note");
  });

  it("shows a table of contents when asked and the post has two or more sections", () => {
    render(
      <PostBody toc html="<h2>하나</h2><p>a</p><h3>세부</h3><h2>둘</h2>" />,
    );
    const nav = screen.getByRole("navigation", { name: "목차" });
    const links = Array.from(nav.querySelectorAll("a")).map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["하나", "#하나"],
      ["세부", "#세부"],
      ["둘", "#둘"],
    ]);
  });

  it("has no table of contents for short posts or without the toc prop", () => {
    const { unmount } = render(<PostBody toc html="<h2>하나</h2><p>a</p>" />);
    expect(screen.queryByRole("navigation", { name: "목차" })).toBeNull();
    unmount();
    render(<PostBody html="<h2>하나</h2><h2>둘</h2>" />);
    expect(screen.queryByRole("navigation", { name: "목차" })).toBeNull();
  });

  it("opens a clicked image full screen and closes it with the button or Escape", () => {
    const { container } = render(
      <PostBody
        html={'<p>a</p><img src="https://x.test/d.png" alt="발행 흐름">'}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(container.querySelector(".post-body img")!);
    const dialog = screen.getByRole("dialog", { name: "발행 흐름" });
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe(
      "https://x.test/d.png",
    );
    expect(screen.getByRole("button", { name: "닫기" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(container.querySelector(".post-body img")!);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the viewer when the backdrop is clicked but not the image", () => {
    const { container } = render(
      <PostBody html={'<img src="/d.png" alt="그림">'} />,
    );
    fireEvent.click(container.querySelector(".post-body img")!);
    const dialog = screen.getByRole("dialog");
    fireEvent.click(dialog.querySelector("img")!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(dialog);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
