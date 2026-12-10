"use client";

import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import {
  BetweenHorizontalEndIcon,
  BetweenVerticalEndIcon,
  BoldIcon,
  Columns3Icon,
  Grid2x2XIcon,
  Rows3Icon,
  TableIcon,
  CaptionsIcon,
  CodeSquareIcon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  ImageUpIcon,
  ItalicIcon,
  LinkIcon,
  FileCodeIcon,
  ListIcon,
  MessageSquareTextIcon,
  QuoteIcon,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Item = {
  label: string;
  icon: LucideIcon;
  run: (editor: Editor, ctx: { pickImage?: () => void }) => void;
  isActive?: (editor: Editor) => boolean;
  isEnabled?: (editor: Editor) => boolean;
  /** Shown only while this holds (e.g. table controls inside a table). */
  isVisible?: (editor: Editor) => boolean;
};

const inTable = (e: Editor) => e.isActive("table");

/** Asks for an image description (alt): read aloud by screen readers and used by search. */
export function askAlt(message: string, current = ""): string | null {
  const alt = window.prompt(message, current);
  return alt == null ? null : alt.trim();
}

function promptImage(editor: Editor) {
  const src = window.prompt("이미지 주소");
  if (!src) return;
  const alt = askAlt("이미지 설명 (비워 둬도 됩니다)") ?? "";
  editor.chain().focus().setImage({ src, alt }).run();
}

const ITEMS: Item[] = [
  {
    label: "굵게",
    icon: BoldIcon,
    run: (e) => e.chain().focus().toggleBold().run(),
    isActive: (e) => e.isActive("bold"),
  },
  {
    label: "기울임",
    icon: ItalicIcon,
    run: (e) => e.chain().focus().toggleItalic().run(),
    isActive: (e) => e.isActive("italic"),
  },
  {
    label: "제목 2",
    icon: Heading2Icon,
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: (e) => e.isActive("heading", { level: 2 }),
  },
  {
    label: "제목 3",
    icon: Heading3Icon,
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    isActive: (e) => e.isActive("heading", { level: 3 }),
  },
  {
    label: "글머리 목록",
    icon: ListIcon,
    run: (e) => e.chain().focus().toggleBulletList().run(),
    isActive: (e) => e.isActive("bulletList"),
  },
  {
    label: "인용",
    icon: QuoteIcon,
    run: (e) => e.chain().focus().toggleBlockquote().run(),
    isActive: (e) => e.isActive("blockquote"),
  },
  {
    label: "코드블록",
    icon: CodeSquareIcon,
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
    isActive: (e) => e.isActive("codeBlock"),
  },
  {
    label: "코드 파일명",
    icon: FileCodeIcon,
    run: (e) => {
      const previous = e.getAttributes("codeBlock").filename as string | null;
      const filename = window.prompt(
        "파일명 (비우면 언어 이름 표시)",
        previous ?? "",
      );
      if (filename === null) return;
      e.chain()
        .focus()
        .updateAttributes("codeBlock", { filename: filename.trim() || null })
        .run();
    },
    isEnabled: (e) => e.isActive("codeBlock"),
  },
  {
    label: "각주",
    icon: MessageSquareTextIcon,
    run: (e) => {
      const text = window.prompt("여백에 표시할 주석 (텍스트만)");
      if (text?.trim()) e.chain().focus().insertFootnote(text.trim()).run();
    },
  },
  {
    label: "링크",
    icon: LinkIcon,
    run: (e) => {
      const previous = e.getAttributes("link").href as string | undefined;
      const url = window.prompt("링크 주소", previous ?? "https://");
      if (url === null) return;
      if (url === "")
        e.chain().focus().extendMarkRange("link").unsetLink().run();
      else
        e.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    },
    isActive: (e) => e.isActive("link"),
  },
  {
    label: "이미지",
    icon: ImageUpIcon,
    // Without an upload handler, fall back to asking for an address.
    run: (e, { pickImage }) => (pickImage ? pickImage() : promptImage(e)),
  },
  {
    label: "이미지 주소",
    icon: ImageIcon,
    run: (e) => promptImage(e),
  },
  {
    label: "이미지 설명",
    icon: CaptionsIcon,
    run: (e) => {
      const alt = askAlt("이미지 설명", e.getAttributes("image").alt ?? "");
      if (alt !== null)
        e.chain().focus().updateAttributes("image", { alt }).run();
    },
    isEnabled: (e) => e.isActive("image"),
  },
  {
    label: "표",
    icon: TableIcon,
    run: (e) =>
      e
        .chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run(),
    isActive: inTable,
  },
  {
    label: "행 추가",
    icon: BetweenHorizontalEndIcon,
    run: (e) => e.chain().focus().addRowAfter().run(),
    isVisible: inTable,
  },
  {
    label: "열 추가",
    icon: BetweenVerticalEndIcon,
    run: (e) => e.chain().focus().addColumnAfter().run(),
    isVisible: inTable,
  },
  {
    label: "행 삭제",
    icon: Rows3Icon,
    run: (e) => e.chain().focus().deleteRow().run(),
    isVisible: inTable,
  },
  {
    label: "열 삭제",
    icon: Columns3Icon,
    run: (e) => e.chain().focus().deleteColumn().run(),
    isVisible: inTable,
  },
  {
    label: "표 삭제",
    icon: Grid2x2XIcon,
    run: (e) => e.chain().focus().deleteTable().run(),
    isVisible: inTable,
  },
];

export function Toolbar({
  editor,
  pickImage,
}: {
  editor: Editor;
  /** Opens the file picker for an image upload. */
  pickImage?: () => void;
}) {
  // Re-render only when the active marks change, not on every keystroke.
  const active = useEditorState({
    editor,
    selector: ({ editor }) =>
      ITEMS.map((item) => ({
        active: item.isActive?.(editor) ?? false,
        enabled: item.isEnabled?.(editor) ?? true,
        visible: item.isVisible?.(editor) ?? true,
      })),
  });

  return (
    <div
      role="toolbar"
      aria-label="서식"
      className="flex flex-wrap gap-1 border-b p-1"
    >
      {ITEMS.map((item, i) =>
        !active[i].visible ? null : (
          <Button
            key={item.label}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={item.label}
            aria-pressed={active[i].active}
            disabled={!active[i].enabled}
            title={item.label}
            className={cn(
              active[i].active && "bg-accent text-accent-foreground",
            )}
            onClick={() => item.run(editor, { pickImage })}
          >
            <item.icon className="size-4" />
          </Button>
        ),
      )}
    </div>
  );
}
