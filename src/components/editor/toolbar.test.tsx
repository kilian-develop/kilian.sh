import { Editor } from "@tiptap/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentExtensions } from "./extensions";
import { Toolbar } from "./toolbar";

const content = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "앞 문단" }] },
    { type: "image", attrs: { src: "https://cdn.test/a.png", alt: "옛 설명" } },
  ],
};

let editor: Editor;
afterEach(() => {
  editor?.destroy();
  vi.restoreAllMocks();
});

describe("image description button", () => {
  it("is off until an image is selected, then edits its alt", async () => {
    editor = new Editor({ extensions: contentExtensions, content });
    const prompt = vi.spyOn(window, "prompt").mockReturnValue(" 새 설명 ");
    render(<Toolbar editor={editor} />);
    const button = screen.getByRole("button", { name: "이미지 설명" });
    expect(button).toBeDisabled();

    let imagePos = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "image") imagePos = pos;
    });
    editor.commands.setNodeSelection(imagePos);
    await vi.waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);

    expect(prompt).toHaveBeenCalledWith("이미지 설명", "옛 설명");
    expect(editor.getJSON().content?.[1].attrs?.alt).toBe("새 설명");
  });

  it("keeps the description when the prompt is cancelled", async () => {
    editor = new Editor({ extensions: contentExtensions, content });
    vi.spyOn(window, "prompt").mockReturnValue(null);
    render(<Toolbar editor={editor} />);
    let imagePos = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "image") imagePos = pos;
    });
    editor.commands.setNodeSelection(imagePos);
    const button = screen.getByRole("button", { name: "이미지 설명" });
    await vi.waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(editor.getJSON().content?.[1].attrs?.alt).toBe("옛 설명");
  });
});
