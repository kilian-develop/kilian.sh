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
});
