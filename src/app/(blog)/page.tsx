import { PostIndex } from "@/components/post/post-index";
import { getPublishedPosts } from "@/lib/posts/queries";

export default async function HomePage() {
  return <PostIndex result={await getPublishedPosts()} activeTag={null} />;
}
