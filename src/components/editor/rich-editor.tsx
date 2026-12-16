"use client";

import Placeholder from "@tiptap/extension-placeholder";
import {
  EditorContent,
  useEditor,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { UploadImageResult } from "@/lib/posts/image-upload";
import { contentExtensions } from "./extensions";
import { askAlt, Toolbar } from "./toolbar";

type RichEditorProps = {
  value?: JSONContent;
  onChange: (json: JSONContent, html: string) => void;
  /** Stores an image and gives back its URL; turns on picking, pasting and dropping images. */
  uploadImage?: (file: File) => Promise<UploadImageResult>;
  /** Shows an upload error; a toast by default. */
  onError?: (message: string) => void;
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

const imageFiles = (files: FileList | File[] | null | undefined) =>
  Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));

export function RichEditor({
  value,
  onChange,
  uploadImage,
  onError = (message) => toast.error(message),
  placeholder = "이야기를 시작해 보세요...",
}: RichEditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const editorRef = useRef<Editor | null>(null);
  // The editor's handlers are created once; read the latest props through a ref.
  const upload = useRef({ uploadImage, onError });
  useEffect(() => {
    upload.current = { uploadImage, onError };
  });

  /** Uploads the files one by one and inserts each image at `at` (or the cursor). */
  async function insertImages(editor: Editor, files: File[], at?: number) {
    let pos = at;
    for (const file of files) {
      const result = await upload.current.uploadImage!(file);
      if (!result.ok) {
        upload.current.onError(result.error);
        continue;
      }
      const alt = askAlt(`이미지 설명 (${file.name}, 비워 둬도 됩니다)`) ?? "";
      const image = { type: "image", attrs: { src: result.url, alt } };
      if (pos === undefined) editor.chain().focus().insertContent(image).run();
      else {
        editor.chain().insertContentAt(pos, image).run();
        pos = editor.state.selection.to;
      }
    }
  }

  const editor = useEditor({
    // SSR-safe: render on the client only to avoid hydration mismatches.
    immediatelyRender: false,
    extensions: [...contentExtensions, Placeholder.configure({ placeholder })],
    content: value,
    editorProps: {
      attributes: {
        class: "post-body min-h-80 px-4 py-3 focus:outline-none",
      },
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (!upload.current.uploadImage || files.length === 0) return false;
        event.preventDefault();
        if (editorRef.current) void insertImages(editorRef.current, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imageFiles(event.dataTransfer?.files);
        if (moved || !upload.current.uploadImage || files.length === 0)
          return false;
        event.preventDefault();
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        })?.pos;
        if (editorRef.current) void insertImages(editorRef.current, files, at);
        return true;
      },
    },
    // Report the starting document too, so saving without edits keeps existing content.
    onCreate: ({ editor }) => {
      editorRef.current = editor;
      onChange(plainJson(editor), editor.getHTML());
    },
    onUpdate: ({ editor }) => onChange(plainJson(editor), editor.getHTML()),
  });

  if (!editor)
    return <div className="min-h-80 rounded-md border" aria-busy="true" />;

  return (
    <div className="min-w-0 rounded-md border">
      <Toolbar
        editor={editor}
        pickImage={uploadImage ? () => fileInput.current?.click() : undefined}
      />
      <EditorContent editor={editor} />
      {uploadImage && (
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          aria-label="이미지 파일"
          onChange={(e) => {
            const files = imageFiles(e.target.files);
            e.target.value = "";
            void insertImages(editor, files);
          }}
        />
      )}
    </div>
  );
}
