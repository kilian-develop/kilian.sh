import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import { describe, expect, it } from "vitest";
import { contentExtensions } from "@/components/editor/extensions";
import { docToMarkdown } from "./from-doc";
import { markdownToDoc } from "./to-doc";

/** A document shaped the way the editor saves it. */
const editorDoc = (html: string): JSONContent =>
  generateJSON(html, contentExtensions);
const roundTrip = (doc: JSONContent) =>
  markdownToDoc(docToMarkdown(doc).markdown).content;

describe("docToMarkdown round trip", () => {
  const cases: Record<string, string> = {
    heading: "<h2>소제목</h2><h3>작은 제목</h3>",
    marks:
      '<p><strong>굵게</strong>와 <em>기울임</em>, <s>취소</s>, <code>a*b</code>, <a href="https://x.dev/a_(b)">링크 <strong>굵은</strong></a></p>',
    "margin note with brackets":
      '<p>문장<span data-footnote="" data-text="배열 [0] 과 ] \\ 기호 & <T>"></span> 다음</p>',
    "code block with file name and fences":
      '<pre data-filename="A.java"><code class="language-java">int a = 1;\n```\nString s = "x";</code></pre>',
    "code block without language": "<pre><code>plain\n  indented</code></pre>",
    image: '<img src="https://x.dev/a b.png" alt="그림 [1]">',
    "nested lists":
      "<ul><li><p>하나</p><ul><li><p>둘</p><ol><li><p>셋</p></li></ol></li></ul></li><li><p>넷</p></li></ul>",
    "ordered list start":
      '<ol start="3"><li><p>셋</p></li><li><p>넷</p></li></ol>',
    table:
      "<table><tbody><tr><th><p>구분</p></th><th><p>Retry</p></th></tr><tr><td><p><strong>목표</strong></p></td><td><p>a | b</p></td></tr></tbody></table>",
    "bold quote before a Korean particle":
      "<p>여기서의 <strong>\"조금 있다가\"</strong>는 얼마일까요?</p>",
    "table with a pipe in code":
      "<table><tbody><tr><th><p>식</p></th></tr><tr><td><p><code>a|b</code> 와 c</p></td></tr></tbody></table>",
    blockquote: "<blockquote><p>인용 첫 줄</p><p>둘째 문단</p></blockquote>",
    "rule and hard break": "<p>위</p><hr><p>한 줄<br>다음 줄</p>",
    "image in a list item":
      '<ul><li><p>항목</p><img src="https://x.dev/a.png" alt="a"></li></ul>',
    "hard break inside marks": "<p><strong>굵은<br>줄</strong> 끝</p>",
    "markdown-looking text":
      "<p>* 별표 _밑줄_ # 샵 1. 번호 &gt; 꺾쇠 `틱` [괄호] ~~물결~~ &amp;amp; https://x.dev www.x.dev ^[아님]</p><p>- 대시</p><p>+ 플러스</p><p>---</p><p>2) 괄호번호</p>",
  };

  for (const [name, html] of Object.entries(cases)) {
    it(`keeps ${name}`, () => {
      const doc = editorDoc(html);
      expect(roundTrip(doc)).toEqual(doc);
    });
  }

  it("keeps everything together in one post", () => {
    const doc = editorDoc(Object.values(cases).join(""));
    expect(roundTrip(doc)).toEqual(doc);
    expect(docToMarkdown(doc).warnings).toEqual([]);
  });
});

describe("docToMarkdown output", () => {
  it("writes the documented syntax", () => {
    const doc = editorDoc(
      '<p>a<span data-footnote="" data-text="note"></span></p><pre data-filename="A.java"><code class="language-java">x</code></pre>',
    );
    expect(docToMarkdown(doc).markdown).toBe(
      'a^[note]\n\n```java title="A.java"\nx\n```\n',
    );
  });

  it("moves spaces at mark edges outside the markers", () => {
    const doc = editorDoc("<p>앞 <strong>굵게 </strong>뒤</p>");
    expect(docToMarkdown(doc).markdown).toBe("앞 **굵게** 뒤\n");
  });

  it("drops a line break at the end of a block instead of writing a backslash", () => {
    const doc = editorDoc("<p>b<br></p>");
    expect(docToMarkdown(doc).markdown).toBe("b\n");
    expect(roundTrip(doc)).toEqual(editorDoc("<p>b</p>"));
  });

  it("turns a line break in a heading into a space and warns", () => {
    const { markdown, warnings } = docToMarkdown(editorDoc("<h2>a<br>b</h2>"));
    expect(markdown).toBe("## a b\n");
    expect(warnings).toEqual(["제목 안의 줄바꿈은 공백으로 바꿨습니다"]);
  });

  it("keeps the text of an unknown node and warns", () => {
    const doc: JSONContent = {
      type: "doc",
      content: [{ type: "mystery", content: [{ type: "text", text: "내용" }] }],
    };
    const { markdown, warnings } = docToMarkdown(doc);
    expect(markdown).toContain("내용");
    expect(warnings).toEqual([
      "마크다운으로 바꿀 수 없는 요소(mystery)는 텍스트만 넣었습니다",
    ]);
  });
});

describe("docToMarkdown tables", () => {
  it("writes a GFM table with the first row as header and escaped pipes", () => {
    const doc = editorDoc(
      "<table><tbody><tr><th><p>구분</p></th><th><p>Retry</p></th></tr><tr><td><p>목표</p></td><td><p>a | b</p></td></tr></tbody></table>",
    );
    expect(docToMarkdown(doc)).toEqual({
      markdown: "| 구분 | Retry |\n| --- | --- |\n| 목표 | a \\| b |\n",
      warnings: [],
    });
  });
});
