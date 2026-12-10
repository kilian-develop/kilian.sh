import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { EmptyState } from "@/components/post/empty-state";
import { PostBody } from "@/components/post/post-body";
import { getAboutPost } from "@/lib/posts/queries";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/about", { title: "소개" });
}

export default async function AboutPage() {
  const about = await getAboutPost();
  if (!about) return <EmptyState>소개 글을 준비 중입니다.</EmptyState>;

  return (
    <article>
      <h1 className="max-w-measure mb-14 text-[28px] leading-[1.4] font-bold sm:text-[34px]">
        {about.title}
      </h1>
      <PostBody html={about.content_html} />
    </article>
  );
}
