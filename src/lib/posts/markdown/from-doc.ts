import type { JSONContent } from "@tiptap/core";

export type DocMarkdown = { markdown: string; warnings: string[] };

type Mark = NonNullable<JSONContent["marks"]>[number];

/** Outermost first: a link may hold bold text, code sits innermost. */
const MARK_ORDER = ["link", "bold", "italic", "strike", "code"] as const;
type KnownMark = (typeof MARK_ORDER)[number];

const HEADING_BREAK_WARNING = "제목 안의 줄바꿈은 공백으로 바꿨습니다";
const unknownNodeWarning = (type: string) =>
  `마크다운으로 바꿀 수 없는 요소(${type})는 텍스트만 넣었습니다`;
const unknownMarkWarning = (type: string) =>
  `마크다운으로 바꿀 수 없는 서식(${type})은 빼고 글자만 넣었습니다`;

/**
 * The editor's document → markdown in the syntax markdownToDoc reads back
 * (`^[note]`, ```` ```lang title="file" ````), so get → edit → update keeps
 * images, margin notes and code file names. What markdown can't express is kept as
 * text and reported in `warnings`.
 */
export function docToMarkdown(doc: JSONContent): DocMarkdown {
  const warnings = new Set<string>();
  const markdown = blocks(doc.content ?? [], warnings);
  return { markdown: markdown ? `${markdown}\n` : "", warnings: [...warnings] };
}

function blocks(nodes: JSONContent[], warnings: Set<string>): string {
  return nodes
    .map((node) => block(node, warnings))
    .filter((text) => text !== "")
    .join("\n\n");
}

function block(node: JSONContent, warnings: Set<string>): string {
  switch (node.type) {
    case "paragraph":
      return inline(node.content ?? [], warnings);
    case "heading": {
      const level = Number(node.attrs?.level ?? 1);
      return `${"#".repeat(level)} ${inline(node.content ?? [], warnings, { heading: true })}`;
    }
    case "blockquote":
      return blocks(node.content ?? [], warnings)
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
    case "bulletList":
      return listItems(node, () => "-", warnings);
    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return listItems(node, (i) => `${start + i}.`, warnings);
    }
    case "codeBlock":
      return codeBlock(node);
    case "horizontalRule":
      return "---";
    case "image":
      return image(node);
    case "table":
      return table(node, warnings);
    default:
      warnings.add(unknownNodeWarning(String(node.type)));
      return escapeText(plainText(node));
  }
}

function listItems(
  list: JSONContent,
  marker: (index: number) => string,
  warnings: Set<string>,
): string {
  return (list.content ?? [])
    .map((item, i) => {
      const prefix = `${marker(i)} `;
      const pad = " ".repeat(prefix.length);
      // Tight items: a nested list follows its paragraph on the next line.
      const body = (item.content ?? [])
        .map((child) => block(child, warnings))
        .filter((text) => text !== "")
        .reduce((acc, text, j, all) => {
          if (j === 0) return text;
          const tight = all.length === 2 && isList(item.content?.[1]);
          return `${acc}${tight ? "\n" : "\n\n"}${text}`;
        }, "");
      return body
        .split("\n")
        .map((line, j) => (j === 0 ? prefix + line : line ? pad + line : ""))
        .join("\n");
    })
    .join("\n");
}

function isList(node: JSONContent | undefined): boolean {
  return node?.type === "bulletList" || node?.type === "orderedList";
}

function codeBlock(node: JSONContent): string {
  const code = plainText(node);
  const longest = Math.max(
    0,
    ...(code.match(/`+/g) ?? []).map((r) => r.length),
  );
  const fence = "`".repeat(Math.max(3, longest + 1));
  const language = String(node.attrs?.language ?? "");
  const filename = node.attrs?.filename as string | null | undefined;
  const title = filename
    ? filename.includes('"')
      ? ` title='${filename}'`
      : ` title="${filename}"`
    : "";
  return `${fence}${language}${title}\n${code}\n${fence}`;
}

function image(node: JSONContent): string {
  const src = String(node.attrs?.src ?? "");
  const alt = String(node.attrs?.alt ?? "");
  const title = node.attrs?.title as string | null | undefined;
  const url = /[\s()<>]/.test(src)
    ? `<${src.replace(/[<>]/g, encodeURIComponent)}>`
    : src;
  const titlePart = title ? ` "${title.replace(/"/g, '\\"')}"` : "";
  return `![${escapeText(alt)}](${url}${titlePart})`;
}

/** A GFM table; the first row is the header. A cell's paragraphs join with spaces. */
function table(node: JSONContent, warnings: Set<string>): string {
  const rows = (node.content ?? []).map((row) =>
    (row.content ?? []).map((cell) =>
      (cell.content ?? [])
        .map((p) =>
          p.type === "paragraph"
            ? inline(p.content ?? [], warnings)
            : escapeText(plainText(p)),
        )
        .join(" ")
        // A cell is one line: line breaks become spaces, and pipes the text escaping
        // left alone (inside code spans) are escaped too, as GFM requires.
        .replace(/\\?\n/g, " ")
        .replace(/(?<!\\)\|/g, "\\|"),
    ),
  );
  if (!rows.length) return "";
  const width = Math.max(...rows.map((r) => r.length));
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
  return [
    line(rows[0]),
    line(Array(width).fill("---")),
    ...rows.slice(1).map(line),
  ].join("\n");
}

function plainText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  return (node.content ?? []).map(plainText).join("");
}

/** Inline content with marks opened and closed as a stack, like prosemirror-markdown. */
function inline(
  allNodes: JSONContent[],
  warnings: Set<string>,
  { heading = false } = {},
): string {
  // A trailing line break has no markdown form ("b\\" would read as a backslash).
  const nodes = [...allNodes];
  while (nodes.at(-1)?.type === "hardBreak") nodes.pop();
  let out = "";
  let open: Mark[] = [];

  const closeTo = (keep: number) => {
    while (open.length > keep) out += closer(open.pop()!);
  };

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const marks = knownMarks(node.marks ?? [], warnings);
    let same = 0;
    while (
      same < open.length &&
      same < marks.length &&
      sameMark(open[same], marks[same])
    ) {
      same++;
    }

    if (node.type === "text") {
      const text = node.text ?? "";
      const isCode = marks.some((m) => m.type === "code");
      // Whitespace can't sit just inside an emphasis marker, so move it outside.
      const lead = isCode ? "" : (text.match(/^\s+/)?.[0] ?? "");
      const trail = isCode
        ? ""
        : (text.slice(lead.length).match(/\s+$/)?.[0] ?? "");
      const core = text.slice(lead.length, text.length - trail.length);

      if (lead && same < open.length) closeTo(same);
      if (lead) {
        out += lead;
        same = commonPrefix(open, marks);
      }
      closeTo(same);
      for (const mark of marks.slice(open.length)) {
        if (mark.type === "code") continue;
        out += opener(mark);
        open.push(mark);
      }
      out += isCode ? codeSpan(core) : escapeText(core, out);
      if (trail) {
        const next = nodes[i + 1];
        const nextMarks = next ? knownMarks(next.marks ?? [], warnings) : [];
        closeTo(commonPrefix(open, nextMarks));
        out += trail;
      }
      continue;
    }

    closeTo(same);
    for (const mark of marks.slice(open.length)) {
      out += opener(mark);
      open.push(mark);
    }
    if (node.type === "hardBreak") {
      if (heading) {
        warnings.add(HEADING_BREAK_WARNING);
        out += " ";
      } else out += "\\\n";
    } else if (node.type === "footnote")
      out += `^[${escapeNote(String(node.attrs?.text ?? ""))}]`;
    else if (node.type === "image") out += image(node);
    else {
      warnings.add(unknownNodeWarning(String(node.type)));
      out += escapeText(plainText(node), out);
    }
  }
  closeTo(0);
  open = [];
  return out;
}

function knownMarks(marks: Mark[], warnings: Set<string>): Mark[] {
  for (const mark of marks) {
    if (!MARK_ORDER.includes(mark.type as KnownMark))
      warnings.add(unknownMarkWarning(mark.type));
  }
  return marks
    .filter((m) => MARK_ORDER.includes(m.type as KnownMark))
    .sort(
      (a, b) =>
        MARK_ORDER.indexOf(a.type as KnownMark) -
        MARK_ORDER.indexOf(b.type as KnownMark),
    );
}

function sameMark(a: Mark, b: Mark): boolean {
  return (
    a.type === b.type && (a.type !== "link" || a.attrs?.href === b.attrs?.href)
  );
}

function commonPrefix(a: Mark[], b: Mark[]): number {
  let n = 0;
  while (n < a.length && n < b.length && sameMark(a[n], b[n])) n++;
  return n;
}

function opener(mark: Mark): string {
  switch (mark.type) {
    case "link":
      return "[";
    case "bold":
      return "**";
    case "italic":
      return "*";
    case "strike":
      return "~~";
    default:
      return "";
  }
}

function closer(mark: Mark): string {
  if (mark.type === "link")
    return `](${linkUrl(String(mark.attrs?.href ?? ""))})`;
  return opener(mark);
}

function linkUrl(href: string): string {
  return /[\s()<>]/.test(href)
    ? `<${href.replace(/[<>]/g, encodeURIComponent)}>`
    : href;
}

function codeSpan(code: string): string {
  const longest = Math.max(
    0,
    ...(code.match(/`+/g) ?? []).map((r) => r.length),
  );
  const ticks = "`".repeat(longest + 1);
  const pad = code.startsWith("`") || code.endsWith("`") ? " " : "";
  return `${ticks}${pad}${code}${pad}${ticks}`;
}

function escapeNote(text: string): string {
  return text.replace(/[\\[\]]/g, (c) => `\\${c}`);
}

/**
 * Escapes text so markdown reads it back literally. `before` is what precedes it on
 * the line, to know whether it starts a line (where #, -, 1. etc. mean something).
 */
function escapeText(text: string, before = ""): string {
  let out = text
    .replace(/[\\`*_[\]<>~|^]/g, (c) => `\\${c}`)
    .replace(/&(?=#?[a-zA-Z0-9]+;)/g, "\\&")
    .replace(/\b(https?|ftp):\/\//gi, "$1\\://")
    .replace(/\bwww\./gi, "www\\.");
  const lineStart = before === "" || before.endsWith("\n");
  if (lineStart) {
    out = out
      .replace(/^(\s*)([#>+=-])/, "$1\\$2")
      .replace(/^(\s*\d+)([.)])/, "$1\\$2");
  }
  return out;
}
