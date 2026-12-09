"use client";

import Placeholder from "@tiptap/extension-placeholder";
import {
  EditorContent,
  useEditor,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import { contentExtensions } from "./extensions";
import { Toolbar } from "./toolbar";

type RichEditorProps = {
  value?: JSONContent;
  onChange: (json: JSONContent, html: string) => void;
  placeholder?: string;
};

/**
 * The document as plain objects. ProseMirror builds node attrs with Object.create(null),
 * and React passes such objects to a server action as opaque references the server
 * cannot read, so they are copied through JSON first.
 */
function plainJson(editor: Editor): JSONContent {
  return JSON.parse(JSON.stringify(editor.getJSON()));
}

export function RichEditor({
  value,
  onChange,
  placeholder = "이야기를 시작해 보세요...",
}: RichEditorProps) {
  const editor = useEditor({
    // SSR-safe: render on the client only to avoid hydration mismatches.
    immediatelyRender: false,
    extensions: [...contentExtensions, Placeholder.configure({ placeholder })],
    content: value,
    editorProps: {
      attributes: {
        class: "post-body min-h-80 px-4 py-3 focus:outline-none",
      },
    },
    // Report the starting document too, so saving without edits keeps existing content.
    onCreate: ({ editor }) => onChange(plainJson(editor), editor.getHTML()),
    onUpdate: ({ editor }) => onChange(plainJson(editor), editor.getHTML()),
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
