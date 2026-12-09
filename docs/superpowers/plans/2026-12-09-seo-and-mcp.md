# SEO + MCP 글쓰기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 블로그에 sitemap·robots·canonical·OG(이미지 포함)·JSON-LD를 갖추고, Claude Code에서 로컬 MCP 서버로 글과 소개 페이지를 읽고·만들고·고치고·발행할 수 있게 한다.

**Architecture:** SEO는 Next 16 메타데이터 파일 규칙(`sitemap.ts`, `robots.ts`, `opengraph-image.tsx`)과 `generateMetadata`로. MCP는 `mcp/` 아래 stdio 서버(tsx로 실행)가 관리자 계정으로 Supabase에 로그인해 쓴다. 저장 규칙은 `src/lib/posts/save.ts`(Next 의존성 없는 순수 모듈)로 분리해 서버 액션과 MCP가 공유하고, 마크다운 ↔ Tiptap 변환은 에디터와 같은 확장 목록(`src/components/editor/extensions.ts`)을 쓴다. 저장 후 MCP가 `POST /api/revalidate`(관리자 토큰 검증)로 캐시를 비운다.

**Tech Stack:** Next.js 16.5 (`next/og` ImageResponse), Supabase JS, Tiptap v3 + `@tiptap/html/server`, `marked`, `@modelcontextprotocol/sdk`, `tsx`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-seo-and-mcp-design.md`

## Global Constraints

- Next 16: 코드 전 `node_modules/next/dist/docs/` 확인. Route Handler에서는 `updateTag` 불가 → `revalidateTag(POSTS_TAG, { expire: 0 })`.
- secret/service_role 키 금지. 비밀값(관리자 이메일·비밀번호)은 `.env.local`(gitignore됨)이나 셸 환경변수로만, 코드·커밋·채팅에 넣지 않는다.
- 사이트 상수는 `src/lib/site.ts` 재사용(`SITE_URL`, `SITE_NAME`, `SITE_INTRO`, `ABOUT_SLUG`). about 글은 sitemap·목록·MCP 글 도구에서 제외. 소개는 `get_about`/`update_about` 전용 도구로만.
- 공개 사이트를 바꾸는 MCP 도구는 `create_post(publish: true)`, `publish_post`, `update_published_post`, `update_about` 넷뿐.
- `update_post`는 초안만, `update_published_post`는 공개 글만. 반대면 오류.
- 마크다운 표기: 여백 주석 `^[텍스트]`, 코드 파일명 ` ```java title="A.java" `.
- 매 Task 끝: `npm test`, `npm run typecheck`, `npm run lint` 통과. 커밋 메시지 끝 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **마크다운 왕복 손실**: 이미지·여백 주석·코드 파일명·중첩 목록이 `get_post` → `update_*` 왕복에서 그대로 남는다. → Task 6 왕복 테스트.
2. **상태 우회**: `update_post`로 공개 글, `update_published_post`로 초안을 고칠 수 없다. about slug는 글 도구로는 조회·수정되지 않고 `get_about`/`update_about`으로만 다룬다. → Task 8 테스트.
3. **revalidate 남용**: 토큰 없음/잘못된 토큰/관리자 아닌 토큰은 캐시를 비우지 못한다. → Task 7 테스트.
4. **JSON-LD 스크립트 탈출**: 제목에 `</script>`가 있어도 `<script>` 밖으로 나가지 않는다. → Task 2 테스트.
5. **OG 이미지 글꼴 실패**: 글꼴 요청이 실패해도 이미지가 200으로 생성된다. → Task 3 테스트.

---

## Part 1 — SEO

### Task 1: sitemap.xml, robots.txt

**Files:**
- Create: `src/app/sitemap.ts`, `src/app/sitemap.test.ts`, `src/app/robots.ts`, `src/app/robots.test.ts`
- Modify: `src/lib/posts/queries.ts` (`PostSummary`에 `updated_at` 추가, select 컬럼 포함)

**Interfaces:**
- Produces: `default function sitemap(): Promise<MetadataRoute.Sitemap>`; `default function robots(): MetadataRoute.Robots`.

- [ ] **Step 1: 테스트** — sitemap: 글 2개(slug `첫-글`, 태그 `C#`) + about 있음 → URL에 `https://kilian.sh/`, `/archive`, `/about`, `/posts/${encodeURIComponent("첫-글")}`(lastModified = updated_at), `/topics/C%23`; about 글이 posts 경로로 없음. `getPublishedPosts` unconfigured → 정적 3개(`/`, `/archive`, `/about`은 about 있을 때만 → 미설정이면 `/`, `/archive`). robots: `rules[0].allow === "/"`, `disallow`에 `/admin`, `/login`, `/search`, `sitemap === "https://kilian.sh/sitemap.xml"`.
- [ ] **Step 2: 실패 확인** — `npm test -- src/app/sitemap src/app/robots` → FAIL.
- [ ] **Step 3: 구현** (`getPublishedPosts`, `getAboutPost`, `countTags`, `topicHref` 재사용).
- [ ] **Step 4:** `npm test && npm run build` → PASS. 빌드 후 `next start`로 `/sitemap.xml`, `/robots.txt` 200 확인.
- [ ] **Step 5: Commit** — `feat(seo): sitemap and robots`

### Task 2: canonical, Open Graph, JSON-LD, 검색 noindex

**Files:**
- Modify: `src/app/layout.tsx` (openGraph 기본: `siteName`, `locale: "ko_KR"`, `type: "website"`; `twitter.card: "summary_large_image"`; `verification.google = process.env.GOOGLE_SITE_VERIFICATION`가 있을 때만)
- Modify: `src/app/(blog)/page.tsx`, `archive/page.tsx`, `about/page.tsx`, `topics/[tag]/page.tsx`, `posts/[slug]/page.tsx` — `alternates.canonical`(상대 경로, 인코딩)
- Modify: `src/app/(blog)/search/page.tsx` — `robots: { index: false, follow: true }`
- Modify: `src/app/(blog)/posts/[slug]/page.tsx` — `generateMetadata`에 `openGraph: { type: "article", publishedTime, modifiedTime, tags, title, description }`, 본문에 `<JsonLd>`
- Create: `src/components/seo/json-ld.tsx` (`JsonLd({ data })` → `<script type="application/ld+json">`), `src/lib/seo/json-ld.ts` (`serializeJsonLd(data: object): string` — `JSON.stringify` 후 `<` → `<`), `src/lib/seo/blog-posting.ts` (`blogPostingJsonLd(post: Post): object`), 각 테스트

**Interfaces:**
- Produces: `serializeJsonLd`, `blogPostingJsonLd(post)` → `{ "@context": "https://schema.org", "@type": "BlogPosting", headline, datePublished, dateModified, author: { "@type": "Person", name: SITE_NAME }, keywords: tags.join(", "), url, image: \`${url}/opengraph-image\`, mainEntityOfPage: url }`.

- [ ] **Step 1: 테스트** — `serializeJsonLd({ headline: "</script><x>" })`에 `</script>` 없음, `</script>` 포함; `blogPostingJsonLd` 필드·URL 인코딩; 글 페이지 `generateMetadata` 결과의 `alternates.canonical === "/posts/" + encodeURIComponent(slug)`, `openGraph.type === "article"`; 검색 페이지 `metadata.robots.index === false`.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test && npm run build` → PASS.
- [ ] **Step 5: Commit** — `feat(seo): canonical urls, open graph and BlogPosting data`

### Task 3: OG 이미지

**Files:**
- Create: `src/lib/seo/og-font.ts` (`loadOgFont(text: string): Promise<ArrayBuffer | null>` — `https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@700&text=${encodeURIComponent(text)}` CSS에서 `src: url(...)` 추출 → fetch → ArrayBuffer; 어떤 실패든 `null`), `src/lib/seo/og-font.test.ts`
- Create: `src/lib/seo/og-card.tsx` (`ogCard({ title, meta }): JSX` — 흰 배경, 상단 `kilian.sh`, 세리프 제목 최대 3줄(`lineClamp` 또는 글자 수 자르기), 하단 meta, 색 #1A1A1A/#6B6B6B)
- Create: `src/app/opengraph-image.tsx` (사이트: 제목 `SITE_NAME`, meta `SITE_INTRO`), `src/app/(blog)/posts/[slug]/opengraph-image.tsx` (글 제목, `YYYY.MM.DD · 태그`; 없는 글은 사이트 카드)
- 두 파일 모두 `export const size = { width: 1200, height: 630 }`, `contentType = "image/png"`, `alt`.

- [ ] **Step 1: 테스트** — `loadOgFont`: fetch mock이 CSS(`src: url(https://x/f.ttf) format('truetype')`)와 바이너리를 돌려주면 ArrayBuffer; CSS 요청 실패(throw 또는 500) → `null`; CSS에 url 없음 → `null`.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현** — 글꼴이 `null`이면 `fonts` 옵션 없이 ImageResponse 생성.
- [ ] **Step 4:** `npm test && npm run build` → PASS. `next start` 후 `curl -s -o /dev/null -w "%{http_code} %{content_type}" localhost:PORT/opengraph-image` → `200 image/png`; 네트워크 차단 상황은 단위 테스트로 대체.
- [ ] **Step 5: Commit** — `feat(seo): open graph images`

---

## Part 2 — MCP 글쓰기

### Task 4: 공유 확장 목록과 저장 로직 분리

**Files:**
- Create: `src/components/editor/extensions.ts` — `contentExtensions` (StarterKit `{ codeBlock: false, link: { openOnClick: false, autolink: true, defaultProtocol: "https" } }`, `CodeBlock`, `Image`, `Footnote`). 클라이언트 전용 코드 없음(`"use client"` 없음).
- Modify: `src/components/editor/rich-editor.tsx` — `[...contentExtensions, Placeholder…]`
- Create: `src/lib/posts/save.ts`, `src/lib/posts/save.test.ts`
- Modify: `src/app/admin/posts/actions.ts` — `savePostRow` 호출 + `updateTag`만 남김(기존 `actions.test.ts` 그대로 통과)
- Modify: `src/app/admin/about/actions.ts` — `saveAboutRow` 호출 + `updateTag`만 남김

**Interfaces:**
- Produces (`save.ts`, `import "server-only"` 금지 — MCP가 씀):
  - `type BlogClient = SupabaseClient<Database>`
  - `savePostRow(supabase: BlogClient, input: PostInput, id?: string): Promise<SavePostResult>` — 기존 `savePost`의 검증·태그 정규화·excerpt·insert/update·`published_at` 규칙 그대로(`SavePostResult`는 이 모듈로 이동, actions에서 re-export)
  - `publishPostRow(supabase, id: string): Promise<{ ok: true } | { ok: false; error: string }>` — `status: "published"`, `published_at`은 null일 때만 지금
  - `saveAboutRow(supabase, input: AboutInput): Promise<SaveAboutResult>` — 기존 `saveAbout`의 조회→update/insert 규칙 그대로(`src/app/admin/about/actions.ts`는 이것 + `updateTag`만)
- [ ] **Step 1: 테스트** — `save.test.ts`: 기존 actions 테스트의 가짜 클라이언트 패턴으로 태그 정규화, 초안 published_at null, `publishPostRow`가 `.is("published_at", null)`로 시각 기록; `saveAboutRow` 없으면 insert(slug about, published)·있으면 update. 기존 `about/actions.test.ts` 그대로 통과.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현·이동.** **Step 4:** `npm test` → 기존 포함 PASS.
- [ ] **Step 5: Commit** — `refactor: share post saving and editor extensions`

### Task 5: 마크다운 → 에디터 형식

**Files:**
- Create: `src/lib/posts/markdown/to-doc.ts`, `to-doc.test.ts`
- Modify: `package.json` — 의존성 `marked`, `@tiptap/html`

**Interfaces:**
- Produces: `markdownToDoc(markdown: string): { content: JSONContent; html: string; warnings: string[] }`
  - `marked`(GFM)로 HTML 생성, 커스텀 인라인 확장 `^[...]` → `<span data-footnote="" data-text="…escaped…"></span>`, 코드 펜스 info `lang title="X"` → `<pre data-filename="X"><code class="language-lang">`
  - `@tiptap/html/server`의 `generateJSON(html, contentExtensions)` → `content`; `generateHTML(content, contentExtensions)` → `html`
  - 지원 안 되는 토큰(table, html 블록 등) → 문단 텍스트로 보존 + `warnings`에 `"표는 지원하지 않아 텍스트로 넣었습니다"` 형태
- [ ] **Step 1: 테스트** — `## 제목` → heading level 2; `**굵게**`·`*기울임*`·`~~취소~~`·`` `code` ``·`[링크](https://x)`; `문장^[주석 & 설명]` → footnote 노드 `attrs.text === "주석 & 설명"`, html에 `data-text="주석 &amp; 설명"`; ` ```java title="A.java"\nint a;\n``` ` → codeBlock `{ language: "java", filename: "A.java" }`; `![alt](https://x/a.png)` → image; 중첩 목록; 표 → warnings 1개 + 텍스트 보존; 빈 문자열 → 빈 문서.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: markdown to editor document`

### Task 6: 에디터 형식 → 마크다운 (왕복)

**Files:**
- Create: `src/lib/posts/markdown/from-doc.ts`, `from-doc.test.ts`

**Interfaces:**
- Produces: `docToMarkdown(content: JSONContent): { markdown: string; warnings: string[] }` — paragraph, heading(2–3; 그 외 레벨도 `#` 개수로), bold/italic/strike/code/link 마크, bulletList/orderedList(중첩 들여쓰기 2칸), listItem, blockquote(`> `), horizontalRule(`---`), hardBreak(줄 끝 `\` + 개행), image(`![alt](src)`), codeBlock(` ```lang title="f" `), footnote(`^[text]`, `]`와 `\`는 이스케이프), 마크다운 특수문자 이스케이프. 모르는 노드 → 텍스트만 + warning.
- [ ] **Step 1: 테스트** — 왕복: 다음을 모두 담은 문서 `D`에 대해 `markdownToDoc(docToMarkdown(D).markdown).content`가 `D`와 같다(`toEqual`): 제목, 굵게+링크, 여백 주석(텍스트에 `]` 포함), 파일명 있는 코드블록(코드 안에 ``` 포함 → 펜스 길이 늘림), 이미지, 2단 중첩 목록, 인용, 구분선, 줄바꿈, `*`·`_`·`#`로 시작하는 평문. 모르는 노드 타입 → warning.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: editor document to markdown with round-trip`

### Task 7: 캐시 갱신 API

**Files:**
- Create: `src/app/api/revalidate/route.ts`, `route.test.ts`

**Interfaces:**
- Produces: `POST /api/revalidate` — `Authorization: Bearer <access token>` 필수. 토큰으로 `createClient(url, anonKey, { global: { headers: { Authorization } }, auth: { persistSession: false } })` → `rpc("is_admin")`. true → `revalidateTag(POSTS_TAG, { expire: 0 })`, `200 { revalidated: true }`. 헤더 없음/형식 틀림 → 401, rpc 오류·false → 403, Supabase 미설정 → 503. 캐시하지 않음(동적).
- [ ] **Step 1: 테스트** — 위 4가지 상태 코드, 관리자일 때만 `revalidateTag("posts", { expire: 0 })` 호출.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test && npm run build` → PASS.
- [ ] **Step 5: Commit** — `feat: admin-only cache revalidation endpoint`

### Task 8: MCP 서버

**Files:**
- Create: `mcp/blog/tools.ts` (도구 로직, Supabase 클라이언트·사이트 URL·revalidate 함수를 인자로 받음), `mcp/blog/tools.test.ts`
- Create: `mcp/blog/server.ts` (MCP SDK `McpServer` + `StdioServerTransport`, zod 입력 스키마, 첫 도구 호출 때 `signInWithPassword`로 로그인·캐시, `process.loadEnvFile(".env.local")` 시도 후 환경변수 사용)
- Modify: `package.json` — 의존성 `@modelcontextprotocol/sdk`, devDependency `tsx`, 스크립트 `"mcp:blog": "tsx mcp/blog/server.ts"`
- Modify: `vitest.config.*` include에 `mcp/**/*.test.ts` (필요 시), `tsconfig.json` include에 `mcp`

**Interfaces:**
- Consumes: Task 4 `savePostRow`/`publishPostRow`, Task 5 `markdownToDoc`, Task 6 `docToMarkdown`, `countTags`, `slugify`, `ABOUT_SLUG`.
- Produces (`tools.ts`): `createBlogTools(deps: { supabase: BlogClient; siteUrl: string; revalidate: () => Promise<boolean> })` → 객체 `{ list_tags, list_posts, get_post, create_post, update_post, update_published_post, publish_post, get_about, update_about }`, 각 `(input) => Promise<ToolResult>`; `ToolResult = { ok: true; text: string; data?: unknown; warnings: string[] } | { ok: false; error: string }`.
  - 모든 조회는 `slug != about`. `get_post`/`update_*`/`publish_post`에 about이나 없는 slug → `"글을 찾을 수 없습니다: {slug}"`.
  - `update_post`가 공개 글이면 `"공개된 글입니다. update_published_post를 쓰세요"`; `update_published_post`가 초안이면 `"초안입니다. update_post를 쓰세요"`. `publish_post`가 이미 공개면 오류 아님, "이미 공개된 글입니다".
  - `get_about`: about 글의 제목·마크다운(`docToMarkdown`), 없으면 ok + "소개 글이 아직 없습니다". `update_about(title?, markdown)`: `markdownToDoc` → `saveAboutRow`(title 생략 시 기존 제목, 없으면 "소개"), 결과에 `${siteUrl}/about`.
  - 저장 성공 후 `revalidate()`; false면 warnings에 `"사이트 캐시를 비우지 못했습니다. 반영이 늦을 수 있습니다"`.
  - 결과 text에 글 URL `${siteUrl}/posts/${encodeURIComponent(slug)}`와 상태.
  - `revalidate`는 server.ts에서 `fetch(`${siteUrl}/api/revalidate`, { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } })`.
  - 환경변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `BLOG_ADMIN_EMAIL`, `BLOG_ADMIN_PASSWORD`, `NEXT_PUBLIC_SITE_URL`(선택). 없으면 도구 결과로 무엇이 빠졌는지 알림(값은 출력 금지). 로그인 실패·관리자 아님(`is_admin` false) → 명확한 오류.
- [ ] **Step 1: 테스트** (`tools.test.ts`, 가짜 클라이언트) — list_posts가 about 제외; get_post가 markdown 반환; create_post 기본 초안·`publish: true`면 공개; update_post 공개 글 거부; update_published_post 초안 거부; publish_post 초안 → 공개 + revalidate 호출; about slug 거부(글 도구); get_about 없음/있음; update_about이 saveAboutRow 규칙으로 저장 + revalidate; revalidate false → warning.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: 스모크** — 환경변수 없이 `node`로 서버를 띄워 stdio로 `initialize` → `tools/list` JSON-RPC 전송 스크립트(스크래치) → 도구 9개 이름 확인. 도구 하나 호출 → "환경변수 … 필요" 오류 텍스트(크래시 아님).
- [ ] **Step 6: Commit** — `feat(mcp): local blog posting server`

### Task 9: 설정과 문서, 전체 검증

**Files:**
- Create: `.mcp.json` — `{ "mcpServers": { "blog": { "command": "npm", "args": ["run", "--silent", "mcp:blog"] } } }` (비밀 없음)
- Modify: `README.md` — "MCP로 글쓰기" 절: `.env.local`에 `BLOG_ADMIN_EMAIL`, `BLOG_ADMIN_PASSWORD` 추가, Claude Code에서 서버 승인, 도구 표, 허용목록에 넣지 말 네 도구(`create_post`는 publish 옵션 때문에 포함), 마크다운 표기(`^[…]`, `title="…"`), 이미지 URL만. "SEO" 절: sitemap/robots/OG/JSON-LD, `GOOGLE_SITE_VERIFICATION`, Search Console에 sitemap 제출 방법. "다음 단계"에서 sitemap/OG 제거.
- [ ] **Step 1: 전체 게이트** — `npm run lint && npm run typecheck && npm test && npm run test:db && npm run build` → 모두 통과.
- [ ] **Step 2: 스모크** — `next start` 후 `/sitemap.xml`, `/robots.txt`, `/opengraph-image` 200, 글 페이지 HTML에 `og:title`, `rel="canonical"`, `application/ld+json` 포함(글이 없으면 홈에서 og/canonical만).
- [ ] **Step 3: Commit** — `docs: SEO and MCP posting guide`
