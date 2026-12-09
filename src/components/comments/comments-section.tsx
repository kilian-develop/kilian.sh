import { getCommentThread } from "@/lib/comments/queries";
import { Comments } from "./comments";

/** Comments under a published post: the list is cached server-side, the controls follow the reader. */
export async function CommentsSection({
  postId,
  slug,
}: {
  postId: string;
  slug: string;
}) {
  const thread = await getCommentThread(postId);
  const back = `/posts/${encodeURIComponent(slug)}#comments`;
  return (
    <Comments
      thread={thread}
      postId={postId}
      loginHref={`/login?next=${encodeURIComponent(back)}`}
    />
  );
}
