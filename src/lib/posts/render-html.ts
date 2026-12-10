import { common, createLowlight } from "lowlight";

/*
 * Post-processes the HTML the Tiptap editor saved, at render time:
 *   - footnotes  → numbered sidenotes (shown under top-level paragraphs)
 *   - code       → figure with line numbers, syntax spans, caption and copy button
 *   - h2, h3     → ids from their text, for the table of contents
 *   - img        → loading="lazy", decoding="async"
 *   - table      → wrapped so it scrolls sideways on narrow screens
 * The input is Tiptap output: well-formed, no nested <p>, code text entity-escaped.
 * That is what makes the regex-based scanning below safe.
 */

const lowlight = createLowlight(common);

// Attribute values may contain "<" and ">" (the serializer only escapes & and "),
// so every tag pattern skips quoted runs.
const ATTRS = '(?:[^>"]|"[^"]*")*';
const CODE_BLOCK = new RegExp(
  `<pre\\b${ATTRS}><code\\b${ATTRS}>[\\s\\S]*?<\\/code><\\/pre>`,
  "g",
);
const CODE_PARTS = new RegExp(
  `^<pre\\b(${ATTRS})><code\\b(${ATTRS})>([\\s\\S]*)<\\/code><\\/pre>$`,
);
const FOOTNOTE = new RegExp(
  `<span\\b(${ATTRS}\\bdata-footnote\\b${ATTRS})><\\/span>`,
  "g",
);
const VOID = new Set(["img", "br", "hr", "input", "source", "wbr", "col"]);
const TAG = new RegExp(
  `<(\\/?)([a-zA-Z][a-zA-Z0-9]*)\\b(?:[^>"/]|"[^"]*"|\\/(?!>))*(\\/?)>`,
  "g",
);

type Hast = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: { className?: string[] };
  children?: Hast[];
};

function attr(attrs: string, name: string): string | null {
  const match = attrs.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? match[1] : null;
}

/** A note's text as safe HTML: decoded from the attribute, then escaped once. */
function noteText(attrs: string): string {
  return escapeText(decodeText(attr(attrs, "data-text") ?? ""));
}

function escapeText(text: string): string {
  return text.replace(/[&<>]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;",
  );
}

function decodeText(html: string): string {
  return html
    .replace(/&nbsp;/g, "\u00a0")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function hastToHtml(node: Hast): string {
  if (node.type === "text") return escapeText(node.value ?? "");
  const inner = (node.children ?? []).map(hastToHtml).join("");
  if (node.type !== "element") return inner;
  const cls = node.properties?.className?.join(" ");
  return `<${node.tagName}${cls ? ` class="${cls}"` : ""}>${inner}</${node.tagName}>`;
}

/** Splits HTML into its top-level elements (and any text between them). */
function topLevelBlocks(html: string): { html: string; tag: string | null }[] {
  const blocks: { html: string; tag: string | null }[] = [];
  let depth = 0;
  let start = 0;
  let tag: string | null = null;
  for (const m of html.matchAll(TAG)) {
    const [whole, closing, name, selfClosing] = m;
    const index = m.index ?? 0;
    const lower = name.toLowerCase();
    if (closing) {
      depth--;
      if (depth === 0) {
        blocks.push({ html: html.slice(start, index + whole.length), tag });
        start = index + whole.length;
      }
    } else if (VOID.has(lower) || selfClosing) {
      if (depth === 0) {
        if (index > start)
          blocks.push({ html: html.slice(start, index), tag: null });
        blocks.push({ html: whole, tag: lower });
        start = index + whole.length;
      }
    } else {
      if (depth === 0) {
        if (index > start)
          blocks.push({ html: html.slice(start, index), tag: null });
        start = index;
        tag = lower;
      }
      depth++;
    }
  }
  if (start < html.length) blocks.push({ html: html.slice(start), tag: null });
  return blocks;
}

function renderCode(block: string): string {
  const match = block.match(CODE_PARTS);
  if (!match) return block;
  const [, preAttrs, codeAttrs, escaped] = match;
  const language =
    attr(codeAttrs, "class")?.match(/language-([\w+-]+)/)?.[1] ?? null;
  const filename = attr(preAttrs, "data-filename");
  const text = decodeText(escaped);

  const body =
    language && lowlight.registered(language)
      ? hastToHtml(lowlight.highlight(language, text) as Hast)
      : escaped;
  const lineCount = text.replace(/\n$/, "").split("\n").length;
  const gutter = Array.from({ length: lineCount }, (_, i) => i + 1).join("\n");
  const label = escapeText(decodeText(filename ?? language ?? ""));

  return (
    '<figure class="code">' +
    '<div class="code-scroll">' +
    `<span class="gutter" aria-hidden="true">${gutter}</span>` +
    `<pre><code${codeAttrs}>${body}</code></pre>` +
    "</div>" +
    `<figcaption><span>${label}</span><button type="button" data-copy="">복사하기</button></figcaption>` +
    "</figure>"
  );
}

export type TocItem = { id: string; text: string; level: 2 | 3 };

const HEADING = /^<h([23])>([\s\S]*)<\/h\1>$/;
const ANY_TAG = new RegExp(`</?[a-zA-Z]${ATTRS}>`, "g");

/** Keeps Hangul, letters, digits; spaces become "-". Safe inside an id attribute. */
function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Anchors for the top-level h2/h3 blocks, keyed by block index; ids are unique per post. */
function headingAnchors(
  blocks: { html: string; tag: string | null }[],
): Map<number, TocItem> {
  const anchors = new Map<number, TocItem>();
  const used = new Map<string, number>();
  let n = 0;
  blocks.forEach(({ html, tag }, index) => {
    if (tag !== "h2" && tag !== "h3") return;
    const match = html.match(HEADING);
    if (!match) return;
    n++;
    const text = decodeText(match[2].replace(ANY_TAG, "")).trim();
    const base = headingSlug(text) || `section-${n}`;
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    anchors.set(index, {
      id: seen ? `${base}-${seen + 1}` : base,
      text,
      level: match[1] === "2" ? 2 : 3,
    });
  });
  return anchors;
}

/** The post's sections (top-level h2 and h3 with text), with the ids renderPostHtml gives them. */
export function postToc(html: string): TocItem[] {
  return [...headingAnchors(topLevelBlocks(html)).values()].filter(
    (item) => item.text,
  );
}

const IMG_TAG = new RegExp(`<img\\b(${ATTRS})>`, "g");

/** Body images load when scrolled near and decode off the main thread. */
function lazyImages(block: string): string {
  return block.replace(IMG_TAG, (_, attrs: string) => {
    let extra = "";
    if (!/\bloading="/.test(attrs)) extra += ' loading="lazy"';
    if (!/\bdecoding="/.test(attrs)) extra += ' decoding="async"';
    return `<img${attrs}${extra}>`;
  });
}

export function renderPostHtml(html: string): string {
  let n = 0;
  const blocks = topLevelBlocks(html);
  const anchors = headingAnchors(blocks);
  return blocks
    .map(({ html, tag }, index) => {
      let block = html;
      const anchor = anchors.get(index);
      if (anchor)
        block = block.replace(/^<h[23]/, (h) => `${h} id="${anchor.id}"`);
      if (tag === "pre") return renderCode(block);
      if (tag === "table") block = `<div class="table-scroll">${block}</div>`;
      if (block.includes("<img")) block = lazyImages(block);
      // Code nested in lists or quotes gets the same figure.
      if (block.includes("<pre")) block = block.replace(CODE_BLOCK, renderCode);
      if (!block.includes("data-footnote")) return block;

      if (tag === "p") {
        const notes: string[] = [];
        const paragraph = block.replace(FOOTNOTE, (_, attrs: string) => {
          n++;
          notes.push(`<p><b>${n}</b>${noteText(attrs)}</p>`);
          return `<sup class="fn-ref">${n}</sup>`;
        });
        return `<div class="sidenote-row">${paragraph}<aside class="sidenotes">${notes.join("")}</aside></div>`;
      }

      return block.replace(FOOTNOTE, (_, attrs: string) => {
        n++;
        return `<sup class="fn-ref">${n}</sup><span class="sidenote-inline"><b>${n}</b>${noteText(attrs)}</span>`;
      });
    })
    .join("");
}
