import type { Metadata } from "next";
import { PostIndex } from "@/components/post/post-index";
import { getPublishedPosts } from "@/lib/posts/queries";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { getSiteIntro } from "@/lib/site-settings";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/");
}

export default async function HomePage() {
  const [result, intro] = await Promise.all([
    getPublishedPosts(),
    getSiteIntro(),
  ]);
  return <PostIndex result={result} activeTag={null} intro={intro} />;
}
