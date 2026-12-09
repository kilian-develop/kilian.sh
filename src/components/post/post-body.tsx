import { renderPostHtml } from "@/lib/posts/render-html";
import { CopyCodeArea } from "./copy-code";

/**
 * Post HTML in the mockup-12 body style. content_html is written only by admins (RLS),
 * through the Tiptap editor, so it is rendered as-is after renderPostHtml.
 */
export function PostBody({ html }: { html: string }) {
  return <CopyCodeArea className="post-body" html={renderPostHtml(html)} />;
}
