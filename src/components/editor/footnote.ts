import { mergeAttributes, Node } from "@tiptap/react";

declare module "@tiptap/react" {
  interface Commands<ReturnType> {
    footnote: {
      /** Inserts a margin note with the given plain text at the cursor. */
      insertFootnote: (text: string) => ReturnType;
    };
  }
}

/**
 * Inline margin note. Saved as `<span data-footnote="" data-text="…"></span>`;
 * renderPostHtml turns it into a numbered sidenote when the post is shown.
 */
export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      text: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-text") ?? "",
        renderHTML: (attrs) => ({ "data-text": attrs.text }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-footnote]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-footnote": "",
        title: HTMLAttributes["data-text"],
      }),
    ];
  },

  addCommands() {
    return {
      insertFootnote:
        (text) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { text } }),
    };
  },
});
