import type { Metadata } from "next";
import { PostIndex } from "@/components/post/post-index";
import { getPublishedPosts } from "@/lib/posts/queries";
import { pageMetadata } from "@/lib/seo/page-metadata";

export const metadata: Metadata = pageMetadata("/");

export default async function HomePage() {
  return <PostIndex result={await getPublishedPosts()} activeTag={null} />;
}
