import { describe, expect, it } from "vitest";
import { postToc, renderPostHtml } from "./render-html";

const fn = (text: string) =>
  `<span data-text="${text}" data-footnote="" title="${text}"></span>`;

describe("renderPostHtml — sidenotes", () => {
  it("moves a paragraph's notes into a margin column, numbered in order", () => {
    const out = renderPostHtml(`<p>A${fn("one")} B${fn("two")}</p>`);
    expect(out.match(/class="sidenote-row"/g)).toHaveLength(1);
    expect(out).toContain('<sup class="fn-ref">1</sup>');
    expect(out).toContain('<sup class="fn-ref">2</sup>');
    expect(out).toContain(
      '<aside class="sidenotes"><p><b>1</b>one</p><p><b>2</b>two</p></aside>',
    );
    expect(out).not.toContain("data-footnote");
  });

  it("keeps numbering across paragraphs", () => {
    const out = renderPostHtml(`<p>a${fn("x")}</p><p>b${fn("y")}</p>`);
    expect(out).toContain("<b>1</b>x");
    expect(out).toContain("<b>2</b>y");
  });

  it("shows notes outside top-level paragraphs inline", () => {
    const out = renderPostHtml(`<ul><li><p>item${fn("inner")}</p></li></ul>`);
    expect(out).not.toContain("sidenote-row");
    expect(out).toContain(
      '<sup class="fn-ref">1</sup><span class="sidenote-inline"><b>1</b>inner</span>',
    );
  });

  it("does not double-escape note text", () => {
    const out = renderPostHtml(`<p>a${fn("Retry &amp; CB")}</p>`);
    expect(out).toContain("<b>1</b>Retry &amp; CB</p>");
  });
});

describe("renderPostHtml — code", () => {
  it("wraps code in a figure with file name caption and copy button", () => {
    const out = renderPostHtml(
      '<pre data-filename="A.java"><code class="language-java">int a;</code></pre>',
    );
    expect(out).toContain('<figure class="code">');
    expect(out).toContain("<figcaption><span>A.java</span>");
    expect(out).toContain(
      '<button type="button" data-copy="">복사하기</button>',
    );
  });

  it("falls back to the language name", () => {
    const out = renderPostHtml(
      '<pre><code class="language-java">int a;</code></pre>',
    );
    expect(out).toContain("<figcaption><span>java</span>");
  });

  it("numbers lines, ignoring one trailing newline", () => {
    const out = renderPostHtml("<pre><code>a\nb\nc\n</code></pre>");
    expect(out).toContain(
      '<span class="gutter" aria-hidden="true">1\n2\n3</span>',
    );
  });

  it("highlights keywords and keeps escaped text escaped", () => {
    const out = renderPostHtml(
      '<pre><code class="language-java">return a &lt; b;</code></pre>',
    );
    expect(out).toContain('<span class="hljs-keyword">return</span>');
    expect(out).toContain("&lt;");
    expect(out).not.toMatch(/a < b/);
  });

  it("leaves unknown languages as plain escaped text", () => {
    const out = renderPostHtml(
      '<pre><code class="language-nope">x &amp; y</code></pre>',
    );
    expect(out).toContain('<code class="language-nope">x &amp; y</code>');
  });
});

describe("renderPostHtml — review fixes", () => {
  it("keeps non-breaking spaces in highlighted code as spaces, not &nbsp; text", () => {
    const out = renderPostHtml(
      '<pre><code class="language-java">int&nbsp;a;</code></pre>',
    );
    expect(out).not.toContain("&amp;nbsp;");
    expect(out).toContain("\u00a0");
  });

  it("turns code blocks nested in lists into figures too", () => {
    const out = renderPostHtml(
      '<ul><li><p>a</p><pre><code class="language-java">int a;</code></pre></li></ul>',
    );
    expect(out).toContain('<li><p>a</p><figure class="code">');
    expect(out).toContain("<figcaption><span>java</span>");
  });
});

describe("renderPostHtml — passthrough", () => {
  it("returns HTML without notes, code or images unchanged", () => {
    const html =
      "<blockquote><p>q</p></blockquote><p>a <strong>b</strong></p><ul><li><p>c</p></li></ul>";
    expect(renderPostHtml(html)).toBe(html);
  });
});

describe("renderPostHtml margin note text", () => {
  it("shows < in a note as text, not markup", () => {
    const html = renderPostHtml(
      '<p>a<span data-footnote="" data-text="List<String> &amp; x"></span></p>',
    );
    expect(html).toContain("List&lt;String&gt; &amp; x");
    expect(html).not.toContain("<String>");
  });

  it("keeps block boundaries when a note contains <", () => {
    const html = renderPostHtml(
      '<p>a<span data-footnote="" data-text="List<String>"></span></p><p>b<span data-footnote="" data-text="two"></span></p>',
    );
    expect(html.match(/class="sidenote-row"/g)).toHaveLength(2);
  });
});

describe("renderPostHtml code file name", () => {
  it("shows markup in a file name as text", () => {
    const html = renderPostHtml(
      '<pre data-filename="<img src=x onerror=alert(1)//"><code class="language-js">x</code></pre>',
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)//");
    expect(html).toContain('<figure class="code"');
  });

  it("still renders the figure when the file name contains >", () => {
    const html = renderPostHtml(
      '<ul><li><pre data-filename="Map<K,V>.java"><code class="language-java">x</code></pre></li></ul>',
    );
    expect(html).toContain('<figure class="code"');
    expect(html).toContain("Map&lt;K,V&gt;.java");
  });

  it("keeps the next block separate after a file name with <", () => {
    const html = renderPostHtml(
      '<pre data-filename="Map<K,V>.java"><code>x</code></pre><p>뒤<span data-footnote="" data-text="n"></span></p>',
    );
    expect(html).toContain('<figure class="code"');
    expect(html).toContain('<div class="sidenote-row"><p>뒤');
  });
});

describe("renderPostHtml — heading anchors", () => {
  const html =
    "<h2>문제: 거절할 줄</h2><p>x</p><h3>A &amp; B</h3><h2>문제: 거절할 줄</h2><h2><strong></strong></h2>";

  it("gives top-level h2 and h3 ids from their text, unique per post", () => {
    expect(renderPostHtml(html)).toBe(
      '<h2 id="문제-거절할-줄">문제: 거절할 줄</h2><p>x</p><h3 id="a-b">A &amp; B</h3>' +
        '<h2 id="문제-거절할-줄-2">문제: 거절할 줄</h2><h2 id="section-4"><strong></strong></h2>',
    );
  });

  it("lists the same headings as a table of contents", () => {
    expect(postToc(html)).toEqual([
      { id: "문제-거절할-줄", text: "문제: 거절할 줄", level: 2 },
      { id: "a-b", text: "A & B", level: 3 },
      { id: "문제-거절할-줄-2", text: "문제: 거절할 줄", level: 2 },
    ]);
  });

  it("leaves headings that already carry attributes alone", () => {
    expect(renderPostHtml('<h2 class="x">T</h2>')).toBe('<h2 class="x">T</h2>');
  });
});

describe("images", () => {
  it("load lazily and decode off the main thread, keeping their size", () => {
    expect(
      renderPostHtml(
        '<p>a</p><img src="https://x/a.png" alt="a" width="10" height="5">',
      ),
    ).toBe(
      '<p>a</p><img src="https://x/a.png" alt="a" width="10" height="5" loading="lazy" decoding="async">',
    );
  });

  it("keeps a loading attribute that is already there", () => {
    expect(renderPostHtml('<img src="a" loading="eager">')).toBe(
      '<img src="a" loading="eager" decoding="async">',
    );
  });
});

describe("tables", () => {
  it("wraps a table so it scrolls sideways on narrow screens", () => {
    const html = renderPostHtml(
      "<p>앞</p><table><tbody><tr><th><p>a</p></th></tr></tbody></table>",
    );
    expect(html).toContain(
      '<div class="table-scroll"><table><tbody><tr><th><p>a</p></th></tr></tbody></table></div>',
    );
  });
});
