import { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { CodeBlock } from "./code-block";
import { Footnote } from "./footnote";

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

function make(content: string) {
  editor = new Editor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlock,
      Footnote,
    ],
    content,
  });
  return editor;
}

describe("Footnote", () => {
  it("serializes the note text, escaped, into a data attribute", () => {
    const e = make("<p>본문</p>");
    e.chain().focus("end").insertFootnote("Retry & CB").run();
    expect(e.getHTML()).toContain('data-footnote=""');
    expect(e.getHTML()).toContain('data-text="Retry &amp; CB"');
  });

  it("restores the note text from saved HTML", () => {
    const e = make(
      '<p>a<span data-footnote="" data-text="노트 &quot;1&quot;"></span></p>',
    );
    let text: unknown;
    e.state.doc.descendants((node) => {
      if (node.type.name === "footnote") text = node.attrs.text;
    });
    expect(text).toBe('노트 "1"');
  });
});

describe("CodeBlock filename", () => {
  it("writes data-filename when set and omits it when empty", () => {
    const e = make('<pre><code class="language-java">int a;</code></pre>');
    expect(e.getHTML()).not.toContain("data-filename");
    e.chain()
      .setTextSelection(2)
      .updateAttributes("codeBlock", { filename: "A.java" })
      .run();
    expect(e.getHTML()).toContain('data-filename="A.java"');
  });

  it("reads data-filename back", () => {
    const e = make('<pre data-filename="B.kt"><code>x</code></pre>');
    expect(e.getHTML()).toContain('data-filename="B.kt"');
  });
});
