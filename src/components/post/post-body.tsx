import { postToc, renderPostHtml } from "@/lib/posts/render-html";
import { CopyCodeArea } from "./copy-code";
import { PostToc } from "./post-toc";

/** A table of contents is only worth it with at least this many top-level sections. */
const MIN_TOC_SECTIONS = 2;

/**
 * Post HTML in the mockup-12 body style. content_html is written only by admins (RLS),
 * through the Tiptap editor, so it is rendered as-is after renderPostHtml.
 * With `toc`, wide screens get the post's sections in the right margin.
 */
export function PostBody({
  html,
  toc = false,
}: {
  html: string;
  toc?: boolean;
}) {
  const body = (
    <CopyCodeArea className="post-body" html={renderPostHtml(html)} />
  );
  const items = toc ? postToc(html) : [];
  if (items.filter((i) => i.level === 2).length < MIN_TOC_SECTIONS) return body;
  return (
    <div className="relative">
      {body}
      <PostToc items={items} />
    </div>
  );
}
