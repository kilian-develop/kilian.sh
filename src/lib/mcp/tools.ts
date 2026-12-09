import type { JSONContent } from "@tiptap/core";
import { uploadImage } from "@/lib/mcp/upload-image";
import { docToMarkdown } from "@/lib/posts/markdown/from-doc";
import { markdownToDoc } from "@/lib/posts/markdown/to-doc";
import {
  publishPostRow,
  saveAboutRow,
  savePostRow,
  type BlogClient,
} from "@/lib/posts/save";
import { slugify } from "@/lib/posts/slugify";
import { countTags } from "@/lib/posts/tags";
import { ABOUT_SLUG } from "@/lib/site";
import type { Post } from "@/types/database";

export type ToolResult =
  | { ok: true; text: string; data?: unknown; warnings: string[] }
  | { ok: false; error: string };

export type BlogToolDeps = {
  /** A client signed in as the blog admin. */
  supabase: BlogClient;
  siteUrl: string;
  /** Asks the site to drop its cached posts; false if that failed. */
  revalidate: () => Promise<boolean>;
};

export const REVALIDATE_WARNING =
  "사이트 캐시를 비우지 못했습니다. 반영이 늦을 수 있습니다";

type PostChanges = {
  slug: string;
  title?: string;
  markdown?: string;
  tags?: string[];
  /** undefined keeps the post's series; null or "" takes it out. */
  series?: string | null;
  seriesOrder?: number | null;
};

const fail = (error: string): ToolResult => ({ ok: false, error });
const notFound = (slug: string) => fail(`글을 찾을 수 없습니다: ${slug}`);

/**
 * The MCP tools as plain functions, so they can be tested without a transport.
 * Every write goes through the same saving rules as the admin pages.
 */
export function createBlogTools({
  supabase,
  siteUrl,
  revalidate,
}: BlogToolDeps) {
  const postUrl = (slug: string) =>
    `${siteUrl}/posts/${encodeURIComponent(slug)}`;
  const previewLine = (slug: string) =>
    `\n미리보기: ${siteUrl}/preview/${encodeURIComponent(slug)} (관리자 로그인 필요)`;

  async function findPost(slug: string): Promise<Post | null> {
    if (slug === ABOUT_SLUG) return null;
    const { data } = await supabase
      .from("posts")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    return data;
  }

  async function refreshSite(warnings: string[]) {
    if (!(await revalidate())) warnings.push(REVALIDATE_WARNING);
  }

  async function updatePost(
    expected: "draft" | "published",
    { slug, title, markdown, tags, series, seriesOrder }: PostChanges,
  ): Promise<ToolResult> {
    const post = await findPost(slug);
    if (!post) return notFound(slug);
    if (post.status !== expected) {
      return fail(
        expected === "draft"
          ? "공개된 글입니다. update_published_post를 쓰세요"
          : "초안입니다. update_post를 쓰세요",
      );
    }

    const converted = markdown === undefined ? null : markdownToDoc(markdown);
    const warnings = [...(converted?.warnings ?? [])];
    const result = await savePostRow(
      supabase,
      {
        title: title ?? post.title,
        slug: post.slug,
        content: (converted?.content ?? post.content) as JSONContent,
        contentHtml: converted?.html ?? post.content_html,
        status: post.status,
        tags: tags ?? post.tags,
        series,
        seriesOrder,
      },
      post.id,
    );
    if (!result.ok) return fail(result.error);
    if (post.status === "published") await refreshSite(warnings);
    return {
      ok: true,
      text: `${expected === "draft" ? "초안" : "공개 글"}을 고쳤습니다: ${postUrl(post.slug)}${expected === "draft" ? previewLine(post.slug) : ""}`,
      warnings,
    };
  }

  return {
    async list_tags(): Promise<ToolResult> {
      const { data, error } = await supabase
        .from("posts")
        .select("tags")
        .neq("slug", ABOUT_SLUG);
      if (error) return fail("태그를 읽지 못했습니다");
      const tags = countTags(data ?? []);
      return {
        ok: true,
        text: tags.length
          ? tags.map((t) => `${t.tag} (${t.count})`).join(", ")
          : "태그가 없습니다",
        data: tags,
        warnings: [],
      };
    },

    async list_posts({
      status = "all",
    }: {
      status?: "draft" | "published" | "all";
    }): Promise<ToolResult> {
      const query = supabase
        .from("posts")
        .select("slug, title, status, published_at, updated_at, tags")
        .neq("slug", ABOUT_SLUG);
      const { data, error } = await (
        status === "all" ? query : query.eq("status", status)
      ).order("updated_at", { ascending: false });
      if (error) return fail("글 목록을 읽지 못했습니다");
      const posts = data ?? [];
      return {
        ok: true,
        text: posts.length
          ? posts
              .map(
                (p) =>
                  `- [${p.status === "published" ? "공개" : "초안"}] ${p.title} (${p.slug})`,
              )
              .join("\n")
          : "글이 없습니다",
        data: posts,
        warnings: [],
      };
    },

    async get_post({ slug }: { slug: string }): Promise<ToolResult> {
      const post = await findPost(slug);
      if (!post) return notFound(slug);
      const { markdown, warnings } = docToMarkdown(post.content as JSONContent);
      const data = {
        slug: post.slug,
        title: post.title,
        status: post.status,
        tags: post.tags,
        series: post.series,
        series_order: post.series_order,
        published_at: post.published_at,
        url: postUrl(post.slug),
        markdown,
      };
      return { ok: true, text: JSON.stringify(data, null, 2), data, warnings };
    },

    async create_post({
      title,
      markdown,
      tags = [],
      slug,
      publish = false,
      series,
      seriesOrder,
    }: {
      title: string;
      markdown: string;
      tags?: string[];
      slug?: string;
      publish?: boolean;
      series?: string | null;
      seriesOrder?: number | null;
    }): Promise<ToolResult> {
      const finalSlug = slug?.trim() || slugify(title);
      if (!finalSlug)
        return fail(
          "제목으로 주소(slug)를 만들 수 없습니다. slug를 정해 주세요",
        );
      const { content, html, warnings } = markdownToDoc(markdown);
      const result = await savePostRow(supabase, {
        title,
        slug: finalSlug,
        content,
        contentHtml: html,
        status: publish ? "published" : "draft",
        tags,
        series,
        seriesOrder,
      });
      if (!result.ok) return fail(result.error);
      if (publish) await refreshSite(warnings);
      return {
        ok: true,
        text: `${publish ? "공개했습니다" : "초안으로 저장했습니다"}: ${postUrl(result.slug)}${publish ? "" : previewLine(result.slug)}`,
        data: { slug: result.slug, status: publish ? "published" : "draft" },
        warnings,
      };
    },

    update_post: (changes: PostChanges) => updatePost("draft", changes),

    update_published_post: (changes: PostChanges) =>
      updatePost("published", changes),

    async publish_post({ slug }: { slug: string }): Promise<ToolResult> {
      const post = await findPost(slug);
      if (!post) return notFound(slug);
      if (post.status === "published") {
        return {
          ok: true,
          text: `이미 공개된 글입니다: ${postUrl(slug)}`,
          warnings: [],
        };
      }
      const result = await publishPostRow(supabase, post.id);
      if (!result.ok) return fail(result.error);
      const warnings: string[] = [];
      await refreshSite(warnings);
      return { ok: true, text: `공개했습니다: ${postUrl(slug)}`, warnings };
    },

    async upload_image({
      path,
      slug,
      alt = "",
    }: {
      path: string;
      slug?: string;
      alt?: string;
    }): Promise<ToolResult> {
      const result = await uploadImage(supabase, { path, slug });
      if (!result.ok) return fail(result.error);
      const markdown = `![${alt.replace(/[[\]]/g, "")}](${result.url})`;
      return {
        ok: true,
        text: `이미지를 올렸습니다: ${result.url}\n본문에 넣기: ${markdown}`,
        data: { url: result.url, markdown },
        warnings: [],
      };
    },

    async get_about(): Promise<ToolResult> {
      const { data: about } = await supabase
        .from("posts")
        .select("*")
        .eq("slug", ABOUT_SLUG)
        .maybeSingle();
      if (!about)
        return { ok: true, text: "소개 글이 아직 없습니다", warnings: [] };
      const { markdown, warnings } = docToMarkdown(
        about.content as JSONContent,
      );
      const data = { title: about.title, url: `${siteUrl}/about`, markdown };
      return { ok: true, text: JSON.stringify(data, null, 2), data, warnings };
    },

    async update_about({
      title,
      markdown,
    }: {
      title?: string;
      markdown: string;
    }): Promise<ToolResult> {
      const { data: about } = await supabase
        .from("posts")
        .select("title")
        .eq("slug", ABOUT_SLUG)
        .maybeSingle();
      const { content, html, warnings } = markdownToDoc(markdown);
      const result = await saveAboutRow(supabase, {
        title: title ?? about?.title ?? "소개",
        content,
        contentHtml: html,
      });
      if (!result.ok) return fail(result.error);
      await refreshSite(warnings);
      return {
        ok: true,
        text: `소개 페이지를 저장했습니다: ${siteUrl}/about`,
        warnings,
      };
    },
  };
}

export type BlogTools = ReturnType<typeof createBlogTools>;
