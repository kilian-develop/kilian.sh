import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";

const lowlight = createLowlight(common);

/** Code block with syntax highlighting and an optional file name (`data-filename`). */
export const CodeBlock = CodeBlockLowlight.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      filename: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-filename") || null,
        renderHTML: (attrs) =>
          attrs.filename ? { "data-filename": attrs.filename } : {},
      },
    };
  },
}).configure({ lowlight });
