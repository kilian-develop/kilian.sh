"use client";

import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { common, createLowlight } from "lowlight";
import { Toolbar } from "./toolbar";

const lowlight = createLowlight(common);

type RichEditorProps = {
  value?: JSONContent;
  onChange: (json: JSONContent, html: string) => void;
  placeholder?: string;
};

export function RichEditor({
  value,
  onChange,
  placeholder = "이야기를 시작해 보세요...",
}: RichEditorProps) {
  const editor = useEditor({
    // SSR-safe: render on the client only to avoid hydration mismatches.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      CodeBlockLowlight.configure({ lowlight }),
      Image,
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "prose prose-neutral dark:prose-invert max-w-none min-h-80 px-4 py-3 focus:outline-none",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON(), editor.getHTML()),
  });

  if (!editor)
    return <div className="min-h-80 rounded-md border" aria-busy="true" />;

  return (
    <div className="rounded-md border">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
