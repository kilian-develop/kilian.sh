"use client";

import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlock } from "./code-block";
import { Footnote } from "./footnote";
import { Toolbar } from "./toolbar";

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
      CodeBlock,
      Footnote,
      Image,
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: "post-body min-h-80 px-4 py-3 focus:outline-none",
      },
    },
    // Report the starting document too, so saving without edits keeps existing content.
    onCreate: ({ editor }) => onChange(editor.getJSON(), editor.getHTML()),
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
