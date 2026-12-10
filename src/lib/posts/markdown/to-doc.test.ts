import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { markdownToDoc } from "./to-doc";

const blocks = (md: string) => markdownToDoc(md).content.content ?? [];
const first = (md: string) => blocks(md)[0];
/** All nodes of a type anywhere in the document. */
function find(node: JSONContent, type: string): JSONContent[] {
  const own = node.type === type ? [node] : [];
  return own.concat((node.content ?? []).flatMap((c) => find(c, type)));
}

describe("markdownToDoc", () => {
  it("turns headings into heading nodes", () => {
    expect(first("## 제목")).toMatchObject({
      type: "heading",
      attrs: { level: 2 },
    });
  });

  it("keeps inline marks and links", () => {
    const para = first(
      "**굵게** *기울임* ~~취소~~ `code` [링크](https://x.dev)",
    );
    const marks = (para.content ?? []).flatMap((t) =>
      (t.marks ?? []).map((m) => m.type),
    );
    expect(marks).toEqual(
      expect.arrayContaining(["bold", "italic", "strike", "code", "link"]),
    );
    const link = (para.content ?? []).find((t) =>
      t.marks?.some((m) => m.type === "link"),
    );
    expect(link?.marks?.[0].attrs?.href).toBe("https://x.dev");
  });

  it("turns ^[...] into a margin note with the raw text", () => {
    const { content, html } = markdownToDoc("문장입니다^[주석 & 설명 <b>] 끝");
    const [note] = find(content, "footnote");
    expect(note.attrs?.text).toBe("주석 & 설명 <b>");
    // The serializer escapes & and " in attributes; a bare < is valid there.
    expect(html).toMatch(/data-text="주석 &amp; 설명 (<|&lt;)b(>|&gt;)"/);
  });

  it("allows brackets and escapes inside a margin note", () => {
    const [note] = find(
      markdownToDoc("a^[배열 [0] 과 \\] 문자] b").content,
      "footnote",
    );
    expect(note.attrs?.text).toBe("배열 [0] 과 ] 문자");
  });

  it("keeps the language and file name of a code block", () => {
    const node = first('```java title="A.java"\nint a = 1 < 2;\n```');
    expect(node).toMatchObject({
      type: "codeBlock",
      attrs: { language: "java", filename: "A.java" },
      content: [{ type: "text", text: "int a = 1 < 2;" }],
    });
  });

  it("keeps images by url", () => {
    const [img] = find(
      markdownToDoc("![그림](https://x.dev/a.png)").content,
      "image",
    );
    expect(img.attrs).toMatchObject({
      src: "https://x.dev/a.png",
      alt: "그림",
    });
  });

  it("keeps nested lists", () => {
    const list = first("- 하나\n  - 둘\n- 셋");
    expect(list.type).toBe("bulletList");
    expect(find(list, "bulletList")).toHaveLength(2);
  });

  it("turns a GFM table into a table with a header row", () => {
    const { content, html, warnings } = markdownToDoc(
      "| 구분 | Retry |\n|---|---|\n| **목표** | 일시적 오류 |",
    );
    expect(warnings).toEqual([]);
    const [table] = find(content, "table");
    expect(find(table, "tableRow")).toHaveLength(2);
    expect(find(table, "tableHeader")).toHaveLength(2);
    expect(find(table, "tableCell")).toHaveLength(2);
    expect(html).toContain("<th");
    expect(JSON.stringify(table)).toContain('"bold"');
  });

  it("bolds text that starts or ends with punctuation next to Korean", () => {
    const bold = (md: string) =>
      find(markdownToDoc(md).content, "text")
        .filter((t) => t.marks?.some((m) => m.type === "bold"))
        .map((t) => t.text)
        .join("|");
    expect(bold('여기서의 **"조금 있다가"**는 얼마일까요?')).toBe(
      '"조금 있다가"',
    );
    expect(bold('이를 **"경쟁한다(herd)"**고 부릅니다')).toBe(
      '"경쟁한다(herd)"',
    );
    expect(bold("**작업별 상한(`max`)**이 있습니다")).toBe(
      "작업별 상한(|)", // the code mark excludes bold in the editor
    );
    expect(bold('결국**"임대"**를 셉니다')).toBe('"임대"');
  });

  it("leaves ordinary bold and non-bold stars alone", () => {
    const { html } = markdownToDoc("**굵게**와 ** 띄움** 그리고 2 ** 3 ** 4");
    expect(html).toContain("<strong>굵게</strong>와");
    expect(html).toContain("** 띄움**");
    expect(html).toContain("2 ** 3 ** 4");
  });

  it("keeps raw HTML as text and warns", () => {
    const { content, warnings } = markdownToDoc("<div>안녕</div>");
    expect(warnings).toEqual(["HTML은 지원하지 않아 텍스트로 넣었습니다"]);
    expect(JSON.stringify(content)).toContain("<div>안녕</div>");
  });

  it("returns an empty document for empty input", () => {
    expect(markdownToDoc("")).toMatchObject({
      content: { type: "doc" },
      warnings: [],
    });
  });
});
