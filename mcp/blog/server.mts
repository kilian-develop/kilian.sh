/**
 * Local MCP server for writing kilian.sh posts from Claude Code (stdio).
 * Signs in to Supabase as the blog admin with BLOG_ADMIN_EMAIL / BLOG_ADMIN_PASSWORD,
 * so the database's own admin rules apply. Run: npm run --silent mcp:blog (.mts: ESM, for top-level await)
 */
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { BlogTools, ToolResult } from "@/lib/mcp/tools";
import type { Database } from "@/types/database";

// Secrets live in .env.local (git-ignored) or the shell. Load before reading env.
try {
  process.loadEnvFile(
    fileURLToPath(new URL("../../.env.local", import.meta.url)),
  );
} catch {
  // No .env.local: rely on the environment.
}

const { createBlogTools } = await import("@/lib/mcp/tools");

const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "BLOG_ADMIN_EMAIL",
  "BLOG_ADMIN_PASSWORD",
] as const;

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://kilian.sh"
).replace(/\/+$/, "");

let toolsPromise: Promise<BlogTools> | null = null;

/** Signs in once, on the first tool call; a failed sign-in is retried on the next call. */
function getTools(): Promise<BlogTools> {
  toolsPromise ??= signIn().catch((error: unknown) => {
    toolsPromise = null;
    throw error;
  });
  return toolsPromise;
}

async function signIn(): Promise<BlogTools> {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(
      `환경변수가 필요합니다: ${missing.join(", ")} (.env.local 또는 셸 환경에 넣으세요)`,
    );
  }
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: true } },
  );
  const { error } = await supabase.auth.signInWithPassword({
    email: process.env.BLOG_ADMIN_EMAIL!,
    password: process.env.BLOG_ADMIN_PASSWORD!,
  });
  if (error) throw new Error(`관리자 로그인에 실패했습니다: ${error.message}`);
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) {
    await supabase.auth.signOut();
    throw new Error("이 계정은 블로그 관리자가 아닙니다");
  }

  return createBlogTools({
    supabase,
    siteUrl,
    async revalidate() {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return false;
        const res = await fetch(`${siteUrl}/api/revalidate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.ok;
      } catch {
        return false;
      }
    },
  });
}

function toMcp(result: ToolResult) {
  if (!result.ok) {
    return {
      content: [{ type: "text" as const, text: result.error }],
      isError: true,
    };
  }
  const warnings = result.warnings.map((w) => `⚠️ ${w}`).join("\n");
  return {
    content: [
      {
        type: "text" as const,
        text: warnings ? `${result.text}\n\n${warnings}` : result.text,
      },
    ],
  };
}

async function run(call: (tools: BlogTools) => Promise<ToolResult>) {
  try {
    return toMcp(await call(await getTools()));
  } catch (error) {
    return toMcp({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

const MARKDOWN_HELP =
  '본문은 마크다운(GFM). 여백 주석은 ^[주석 내용], 코드 파일명은 ```java title="A.java" 처럼 씁니다. 이미지는 URL로 넣습니다. 내 컴퓨터의 그림은 먼저 upload_image로 올리고 돌려받은 주소를 쓰세요. 표와 HTML은 텍스트로 들어가고 경고가 나옵니다.';
const slug = z.string().min(1).describe("글 주소(slug)");
const tags = z
  .array(z.string().min(1).max(30))
  .max(10)
  .describe("태그(최대 10개)");

const series = z
  .string()
  .max(60)
  .nullable()
  .describe(
    "시리즈 이름. 같은 이름의 글끼리 묶입니다. null이나 빈 문자열이면 시리즈에서 뺍니다. 생략하면 그대로 둡니다.",
  );
const seriesOrder = z
  .number()
  .int()
  .min(1)
  .max(999)
  .nullable()
  .describe("시리즈 안 순서(1부터). 비우면 발행 순서를 따릅니다.");

const server = new McpServer({ name: "kilian-blog", version: "1.0.0" });

server.registerTool(
  "list_tags",
  {
    description:
      "블로그에서 쓰고 있는 태그와 글 수. 새 글 태그를 정할 때 같은 표기를 쓰려면 먼저 확인하세요.",
    annotations: { readOnlyHint: true },
  },
  () => run((t) => t.list_tags()),
);

server.registerTool(
  "list_posts",
  {
    description: "글 목록(소개 페이지 제외). 최근 수정순.",
    inputSchema: { status: z.enum(["draft", "published", "all"]).optional() },
    annotations: { readOnlyHint: true },
  },
  (args) => run((t) => t.list_posts(args)),
);

server.registerTool(
  "get_post",
  {
    description: `글 하나를 읽습니다. 본문은 마크다운으로 돌려줍니다. 글을 고치기 전에 꼭 먼저 읽고, 고친 전체 본문을 보내세요. ${MARKDOWN_HELP}`,
    inputSchema: { slug },
    annotations: { readOnlyHint: true },
  },
  (args) => run((t) => t.get_post(args)),
);

server.registerTool(
  "create_post",
  {
    description: `새 글을 만듭니다. 기본은 초안(비공개). publish: true는 사용자가 발행을 분명히 요청했을 때만 쓰세요 — 바로 사이트에 공개됩니다. slug를 생략하면 제목으로 만듭니다. ${MARKDOWN_HELP}`,
    inputSchema: {
      title: z.string().min(1),
      markdown: z.string(),
      tags: tags.optional(),
      slug: slug.optional(),
      publish: z.boolean().optional(),
      series: series.optional(),
      seriesOrder: seriesOrder.optional(),
    },
  },
  (args) => run((t) => t.create_post(args)),
);

const updateShape = {
  slug,
  title: z.string().min(1).optional(),
  markdown: z
    .string()
    .optional()
    .describe(
      "주면 본문 전체를 바꿉니다. get_post로 읽은 본문을 고쳐서 전체를 보내세요.",
    ),
  tags: tags.optional(),
  series: series.optional(),
  seriesOrder: seriesOrder.optional(),
};

server.registerTool(
  "update_post",
  {
    description: `초안을 고칩니다(공개된 글은 update_published_post). ${MARKDOWN_HELP}`,
    inputSchema: updateShape,
  },
  (args) => run((t) => t.update_post(args)),
);

server.registerTool(
  "update_published_post",
  {
    description: `이미 공개된 글을 고칩니다. 바로 사이트에 반영되므로 사용자가 요청했을 때만 쓰세요. ${MARKDOWN_HELP}`,
    inputSchema: updateShape,
  },
  (args) => run((t) => t.update_published_post(args)),
);

server.registerTool(
  "publish_post",
  {
    description:
      "초안을 공개합니다. 바로 사이트에 공개되므로 사용자가 발행을 요청했을 때만 쓰세요.",
    inputSchema: { slug },
  },
  (args) => run((t) => t.publish_post(args)),
);

server.registerTool(
  "upload_image",
  {
    description:
      "내 컴퓨터의 이미지 파일(png, jpg, gif, webp, 10MB 이하)을 블로그 이미지 저장소에 올리고 공개 주소와 본문에 넣을 마크다운을 돌려줍니다. 저장소는 공개라서 초안 글의 그림도 주소를 알면 누구나 볼 수 있습니다. 같은 이름이 있으면 덮어쓰지 않고 번호를 붙입니다.",
    inputSchema: {
      path: z.string().min(1).describe("이미지 파일의 절대 경로(~/ 가능)"),
      slug: slug
        .optional()
        .describe(
          "그림을 넣을 글의 slug. 이 이름의 폴더에 올립니다(없으면 uploads)",
        ),
      alt: z
        .string()
        .max(200)
        .optional()
        .describe("그림 설명(마크다운 대체 텍스트)"),
    },
  },
  (args) => run((t) => t.upload_image(args)),
);

server.registerTool(
  "get_about",
  {
    description: "소개 페이지(/about)의 제목과 본문(마크다운)을 읽습니다.",
    annotations: { readOnlyHint: true },
  },
  () => run((t) => t.get_about()),
);

server.registerTool(
  "update_about",
  {
    description: `소개 페이지를 쓰거나 고칩니다. 소개 페이지는 항상 공개라 바로 사이트에 반영됩니다. 고칠 때는 get_about으로 먼저 읽으세요. ${MARKDOWN_HELP}`,
    inputSchema: { title: z.string().min(1).optional(), markdown: z.string() },
  },
  (args) => run((t) => t.update_about(args)),
);

await server.connect(new StdioServerTransport());
