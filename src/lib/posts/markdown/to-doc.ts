import type { JSONContent } from "@tiptap/core";
import { generateHTML, generateJSON } from "@tiptap/html/server";
import {
  Marked,
  type Tokens,
  type TokenizerAndRendererExtension,
} from "marked";
import { contentExtensions } from "@/components/editor/extensions";

export type MarkdownDoc = {
  content: JSONContent;
  html: string;
  warnings: string[];
};

export const HTML_WARNING = "HTML은 지원하지 않아 텍스트로 넣었습니다";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Reads `^[note]` at the start of `src`: brackets may nest, `\x` is a literal x.
 * Returns the raw match and the unescaped note text, or null.
 */
export function readMarginNote(
  src: string,
): { raw: string; text: string } | null {
  if (!src.startsWith("^[")) return null;
  let depth = 1;
  let text = "";
  for (let i = 2; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < src.length) {
      text += src[++i];
      continue;
    }
    if (ch === "\n") return null;
    if (ch === "[") depth++;
    if (ch === "]" && --depth === 0) return { raw: src.slice(0, i + 1), text };
    text += ch;
  }
  return null;
}

const marginNote: TokenizerAndRendererExtension = {
  name: "marginNote",
  level: "inline",
  start: (src) => {
    const at = src.indexOf("^[");
    return at === -1 ? undefined : at;
  },
  tokenizer(src) {
    const note = readMarginNote(src);
    return note
      ? { type: "marginNote", raw: note.raw, text: note.text }
      : undefined;
  },
  renderer: (token) =>
    `<span data-footnote="" data-text="${escapeHtml(token.text)}"></span>`,
};

/** `**…**` whose inside starts or ends with punctuation: the case CommonMark refuses. */
const PUNCTUATED_STRONG =
  /^\*\*(?![\s*])((?:\\.|`[^`\n]*`|[^*\n\\`]|\*(?!\*))+?)(?<![\s\\])\*\*(?!\*)/;
const PUNCTUATION = /[\p{P}\p{S}]/u;

/**
 * CommonMark only closes `**` after punctuation when a space or punctuation follows,
 * so `**"인용"**는` stays as plain stars: Korean particles attach directly. This reads
 * such spans as bold too. Spans whose inside starts and ends with a letter are left to
 * the standard rule, so ordinary markdown parses exactly as before.
 */
const punctuatedStrong: TokenizerAndRendererExtension = {
  name: "punctuatedStrong",
  level: "inline",
  start: (src) => {
    const at = src.indexOf("**");
    return at === -1 ? undefined : at;
  },
  tokenizer(src) {
    const match = PUNCTUATED_STRONG.exec(src);
    if (!match) return undefined;
    const inner = match[1];
    if (!PUNCTUATION.test(inner[0]) && !PUNCTUATION.test(inner.at(-1)!))
      return undefined;
    return {
      type: "punctuatedStrong",
      raw: match[0],
      tokens: this.lexer.inlineTokens(inner),
    };
  },
  renderer(token) {
    return `<strong>${this.parser.parseInline(token.tokens ?? [])}</strong>`;
  },
};

/**
 * An image on its own line comes out of the parser as an empty paragraph plus the
 * image; markdown can't write an empty paragraph, so drop them where the schema allows.
 */
function dropEmptyParagraphs(node: JSONContent): JSONContent {
  if (!node.content) return node;
  // A list item must start with a paragraph, so its first child always stays.
  const keepFirst = node.type === "listItem";
  const kept = node.content
    .filter(
      (c, i) =>
        (keepFirst && i === 0) ||
        !(c.type === "paragraph" && !c.content?.length),
    )
    .map(dropEmptyParagraphs);
  return { ...node, content: kept.length ? kept : node.content };
}

function codeInfo(info: string | undefined): {
  language: string;
  filename: string | null;
} {
  const language = info?.match(/^\S*/)?.[0] ?? "";
  const filename = info?.match(/title=(?:"([^"]*)"|'([^']*)')/);
  return {
    language: language.startsWith("title=") ? "" : language,
    filename: filename ? (filename[1] ?? filename[2]) : null,
  };
}

/**
 * Markdown (CommonMark + GFM) → the editor's document, plus the HTML the editor would
 * save for it. Margin notes are `^[text]`; a code block's file name is `title="A.java"`
 * in its info string. What the editor can't hold (raw HTML) is kept as plain
 * text and reported in `warnings`.
 */
export function markdownToDoc(markdown: string): MarkdownDoc {
  const warnings = new Set<string>();
  const marked = new Marked({
    gfm: true,
    extensions: [marginNote, punctuatedStrong],
    renderer: {
      code({ text, lang }: Tokens.Code) {
        const { language, filename } = codeInfo(lang);
        const pre = filename ? ` data-filename="${escapeHtml(filename)}"` : "";
        const cls = language ? ` class="language-${escapeHtml(language)}"` : "";
        return `<pre${pre}><code${cls}>${escapeHtml(text)}</code></pre>`;
      },
      html({ text, block }: Tokens.HTML | Tokens.Tag) {
        warnings.add(HTML_WARNING);
        const escaped = escapeHtml(block ? text.trimEnd() : text);
        return block ? `<p>${escaped}</p>` : escaped;
      },
      // Keep URLs as written: the default renderer percent-encodes them.
      image({ href, title, text }: Tokens.Image) {
        const t = title ? ` title="${escapeHtml(title)}"` : "";
        return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${t}>`;
      },
      link({ href, title, tokens }: Tokens.Link) {
        const t = title ? ` title="${escapeHtml(title)}"` : "";
        return `<a href="${escapeHtml(href)}"${t}>${this.parser.parseInline(tokens)}</a>`;
      },
      checkbox({ checked }: Tokens.Checkbox) {
        return checked ? "[x] " : "[ ] ";
      },
    },
  });

  const rendered = marked.parse(markdown, { async: false });
  const content = dropEmptyParagraphs(
    generateJSON(rendered, contentExtensions),
  );
  return {
    content,
    html: generateHTML(content, contentExtensions),
    warnings: [...warnings],
  };
}
