import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlock } from "./code-block";
import { Footnote } from "./footnote";

/**
 * The document schema: what a post can contain. Shared by the editor (browser) and
 * the markdown converters (server / MCP), so both read and write the same nodes.
 */
export const contentExtensions = [
  StarterKit.configure({
    codeBlock: false,
    link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
  }),
  CodeBlock,
  Footnote,
  Image,
];
