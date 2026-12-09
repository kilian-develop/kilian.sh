# 블로그 리디자인(12번 시안) + 신규 페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 12번 시안(흑백 세리프 + 여백 주석 + 주제 묶음)을 블로그 전체에 적용하고, 태그·각주·소개 수정 기능과 주제/소개/404/보관함/검색/RSS 페이지를 추가한다.

**Architecture:** 데이터 규칙(태그 정규화, 이전/다음 계산, 검색어 이스케이프, RSS 생성, 본문 HTML 후처리)은 `src/lib/` 의 순수 함수로 만들고 단위 테스트로 고정한다. 쿼리는 기존 `src/lib/posts/queries.ts` 패턴(`"use cache"` + `cacheTag(POSTS_TAG)`, 실패 시 throw 대신 상태값)을 따른다. 저장된 `content_html`은 렌더링 시 `renderPostHtml()`로 후처리해 각주를 여백 주석으로, 코드 블록을 캡션·줄번호·복사 버튼이 있는 figure로 바꾼다.

**Tech Stack:** Next.js 16.5 (cacheComponents), React 19, Tailwind v4 + @tailwindcss/typography, Tiptap v3, Supabase (RLS), Vitest + Testing Library, PGlite(`npm run test:db`).

**Spec:** `docs/superpowers/specs/2026-12-09-blog-redesign-design.md`

## Global Constraints

- Next 16 규칙: 런타임 데이터(`params`, `searchParams`, cookies)는 `<Suspense>` 안에서 읽는다(단, `generateStaticParams`로 정적 param이 되는 경우 제외). 캐시는 `"use cache"` + `cacheTag(POSTS_TAG)` + `cacheLife`. 코드 쓰기 전 `node_modules/next/dist/docs/` 해당 문서 확인.
- `generateStaticParams`는 cacheComponents에서 **최소 1개** param을 반환해야 한다(빈 배열은 빌드 에러).
- DB 변경은 새 마이그레이션 파일로만. 사용자가 Supabase SQL Editor에서 실행. `npm run test:db` 통과.
- 색: 라이트 배경 #FFFFFF, 글자 #1A1A1A, 보조 #4A4A4A, 흐림 #6B6B6B, 선 #E0E0E0, 강한 선 #1A1A1A, 링크 밑줄 #BDBDBD. 강조색 없음. 다크는 반전, 대비 4.5:1 이상.
- 글꼴: Source Serif 4 + Noto Serif KR(본문·제목), Noto Sans KR(UI 보조), IBM Plex Mono(코드·날짜).
- 본문 최대 폭 640px, 19px, 줄간격 1.85. 페이지 최대 폭 940px(본문 640 + 간격 48 + 주석 220).
- 금지: 그라데이션, 보라/인디고, 이모지, 알약 태그, 둥근 카드, 그림자.
- 예약 slug: `about`. 홈·주제·보관함·검색·RSS·이전/다음·`/posts/about`에서 제외.
- 태그: 글당 최대 10개, 1–30자, 표기 유지, 기존 태그와 대소문자만 다르면 기존 표기로.
- 사이트 URL: `https://kilian.sh` (`NEXT_PUBLIC_SITE_URL`로 덮어쓰기 가능). 사이트 이름 `kilian.sh`.
- 홈 소개 문구 상수: `"서버 개발을 하며 배우고 고민한 것을 적습니다."`
- 매 Task 끝: `npm test`, `npm run typecheck`, `npm run lint` 통과. 커밋 author는 로컬 git 설정(kilian) 그대로, 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **특수문자 태그** (`C#`, `C++`, `Node.js`, `a/b`, 한글): `/topics/[tag]` 링크는 `encodeURIComponent`, 페이지는 decode 후 정확 일치 조회. `/`가 든 태그도 404 없이 열린다. → Task 2(`topicHref`) + Task 8 테스트.
2. **검색어가 PostgREST `or()` 필터를 깨는 경우** (`,` `(` `)` `"` `\` `%` `_`): 에러 없이 리터럴로 검색된다. → Task 2 `buildSearchFilter` 테스트.
3. **글 0편 / Supabase 미설정**: 모든 공개 페이지와 `/feed.xml`이 빈 상태로 정상 응답(500 아님). → Task 4 쿼리 테스트 + Task 10 스모크.
4. **about 누출**: about 글이 목록·주제 집계·검색·RSS·이전/다음·`generateStaticParams`에 나오지 않고 `/posts/about`은 404. → Task 4 쿼리 테스트.
5. **RSS XML 이스케이프** (`&`, `<`, `"`가 든 제목/요약): 유효한 XML. → Task 2 `buildRss` 테스트.

---

### Task 1: 태그 칸 마이그레이션

**Files:**
- Create: `supabase/migrations/20261209000002_tags.sql`
- Modify: `supabase/tests/rls.check.mjs`, `src/types/database.ts` (`Post`에 `tags: string[]`), `README.md` (세 번째 SQL 실행 안내)

**Interfaces:**
- Produces: `posts.tags text[] not null default '{}'`, `check (cardinality(tags) <= 10)`, GIN 인덱스 `posts_tags_idx`. `Post.tags: string[]`.

- [ ] **Step 1: rls.check.mjs에 체크 추가** — 기존 posts 체크 뒤에:
  - `"admin can set tags"`: ADMIN으로 `update public.posts set tags = array['Spring','Kafka'] where slug='pub'` → ok, affected 1
  - `"anon reads tags of published posts"`: anon으로 `select tags from public.posts where slug='pub'` → `rows[0].tags` 가 `['Spring','Kafka']`
  - `"more than 10 tags rejected"`: ADMIN으로 11개 배열 update → `!ok`
  - `"non-admin cannot change tags"`: USER update → affected 0
- [ ] **Step 2: 실행해 실패 확인** — `npm run test:db` → Expected: 새 체크 FAIL(column "tags" does not exist).
- [ ] **Step 3: 마이그레이션 작성** — 위 Produces 그대로. GRANT는 테이블 단위가 이미 있어 추가 불필요(주석으로 명시).
- [ ] **Step 4: 통과 확인** — `npm run test:db` → Expected: 전부 PASS (기존 17 + 4).
- [ ] **Step 5: 타입·README 수정, typecheck** — `npm run typecheck` → PASS.
- [ ] **Step 6: Commit** — `feat(db): add tags column to posts`

### Task 2: 순수 함수 라이브러리

**Files:**
- Create: `src/lib/posts/tags.ts`, `src/lib/posts/tags.test.ts`
- Create: `src/lib/posts/neighbors.ts`, `src/lib/posts/neighbors.test.ts`
- Create: `src/lib/posts/search.ts`, `src/lib/posts/search.test.ts`
- Create: `src/lib/rss.ts`, `src/lib/rss.test.ts`
- Create: `src/lib/site.ts` (상수)
- Modify: `src/lib/format-date.ts`, `src/lib/format-date.test.ts`

**Interfaces:**
- Produces:
  - `site.ts`: `SITE_NAME = "kilian.sh"`, `SITE_URL: string` (env `NEXT_PUBLIC_SITE_URL` ?? `"https://kilian.sh"`, 끝 `/` 제거), `SITE_INTRO`, `ABOUT_SLUG = "about"`
  - `parseTagInput(raw: string): string[]` — 쉼표 분리, trim, 빈 값 제거, 대소문자 무시 중복 제거(첫 표기 유지)
  - `canonicalizeTags(tags: string[], existing: string[]): string[]` — 기존 태그와 대소문자 무시 일치하면 기존 표기로, 그 후 다시 대소문자 무시 중복 제거
  - `countTags(posts: { tags: string[] }[]): { tag: string; count: number }[]` — count 내림차순, 같으면 `localeCompare("ko")` 오름차순
  - `topicHref(tag: string): string` — `/topics/${encodeURIComponent(tag)}`
  - `findNeighbors<T extends { slug: string; tags: string[] }>(postsNewestFirst: T[], current: T): { tag: string | null; older: T | null; newer: T | null }` — 기준 태그 = `current.tags[0] ?? null`; 태그가 있으면 그 태그를 가진 글만, 없으면 전체
  - `buildSearchFilter(q: string): string` — `title.ilike."%…%",excerpt.ilike."%…%"` 형태. `\ % _`는 `\`로 LIKE 이스케이프, `"`와 `\`는 PostgREST 큰따옴표 값 규칙대로 이스케이프
  - `buildRss(posts: { slug; title; excerpt; published_at }[], siteUrl: string): string` — RSS 2.0, `<channel>` title/link/description, item 마다 title/link/guid(isPermaLink=true)/pubDate(RFC 822 `toUTCString()`)/description, XML 이스케이프
  - `formatDotDate(iso: string): string` — Seoul 기준 `YYYY.MM.DD`; `yearOf(iso: string): number` — Seoul 기준 연도
- [ ] **Step 1: 테스트 작성** (각 파일). 필수 케이스:
  - `parseTagInput(" Spring, kafka ,, spring,Kafka ")` → `["Spring","kafka"]`
  - `canonicalizeTags(["spring","Redis"], ["Spring","Kafka"])` → `["Spring","Redis"]`; `canonicalizeTags(["spring","SPRING"], ["Spring"])` → `["Spring"]`
  - `countTags([{tags:["A","B"]},{tags:["B"]}])` → `[{tag:"B",count:2},{tag:"A",count:1}]`
  - `topicHref("C#")` → `"/topics/C%23"`, `topicHref("a/b")` → `"/topics/a%2Fb"`
  - `findNeighbors`: 글 [n3(Spring), n2(Kafka), n1(Spring)] 에서 n1 → older null, newer n3, tag "Spring"; 태그 없는 글 → 전체 기준, tag null
  - `buildSearchFilter('a,b')` 결과에 따옴표로 감싼 `a,b` 포함; `buildSearchFilter('50%_"x\\')` → `%`,`_`가 `\%`,`\_`로, `"`가 `\"`로
  - `buildRss`: 제목 `A & <B>` → `A &amp; &lt;B&gt;`; 빈 배열 → item 0개인 유효 문서(`<channel>` 존재)
  - `formatDotDate("2025-12-02T16:00:00Z")` → `"2025.12.03"`(Seoul)
- [ ] **Step 2: 실패 확인** — `npm test -- src/lib` → Expected: 모듈 없음으로 FAIL.
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 통과 확인** — `npm test` → 전부 PASS.
- [ ] **Step 5: Commit** — `feat: tag, neighbor, search and rss helpers`

### Task 3: 입력 스키마·저장 액션 (태그, about 예약, 소개 저장)

**Files:**
- Modify: `src/lib/posts/schema.ts`, `src/lib/posts/schema.test.ts`
- Modify: `src/app/admin/posts/actions.ts`, `src/app/admin/posts/actions.test.ts`
- Create: `src/app/admin/about/actions.ts`, `src/app/admin/about/actions.test.ts`

**Interfaces:**
- Consumes: Task 2 `canonicalizeTags`, `ABOUT_SLUG`.
- Produces:
  - `postInputSchema`에 `tags: z.array(z.string().trim().min(1).max(30, "태그는 30자 이하여야 합니다")).max(10, "태그는 10개까지 붙일 수 있습니다").default([])`; slug가 `ABOUT_SLUG`면 오류 `"about은 소개 페이지용 주소입니다"`.
  - `savePost(input, id?)` — 저장 전 `select tags from posts`(관리자 클라이언트)로 기존 태그를 모아 `canonicalizeTags` 적용 후 `row.tags`에 포함.
  - `aboutInputSchema = { title, content, contentHtml }`(postInputSchema에서 pick).
  - `saveAbout(input): Promise<{ ok: true } | { ok: false; error: string }>` — slug `about` 행이 있으면 update, 없으면 insert(`status: "published"`, `published_at: now`, `tags: []`). 성공 시 `updateTag(POSTS_TAG)`.
- [ ] **Step 1: 테스트** — schema: tags 11개 → 실패 메시지 일치, 31자 → 실패, slug `about` → 실패. actions: 기존 태그 `["Spring"]`일 때 입력 `["spring"]` → insert row의 `tags`가 `["Spring"]`. saveAbout: 기존 행 없음 → insert 호출(slug about, status published); 있음 → update 호출; 둘 다 `updateTag("posts")`.
- [ ] **Step 2: 실패 확인** — `npm test -- src/lib/posts src/app/admin` → FAIL.
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 통과 확인** — `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: tags and about page saving`

### Task 4: 조회 쿼리

**Files:**
- Modify: `src/lib/posts/queries.ts`, `src/lib/posts/queries.test.ts`

**Interfaces:**
- Consumes: `ABOUT_SLUG`, `buildSearchFilter`.
- Produces:
  - `PostSummary`에 `tags` 추가. `getPublishedPosts()` — `.neq("slug", ABOUT_SLUG)` 추가(반환 타입 기존 `PostsResult` 유지).
  - `getPublishedPost(slug)` — `slug === ABOUT_SLUG`면 DB 조회 없이 `null`.
  - `getAboutPost(): Promise<Post | null>` — 발행된 about(공개 클라이언트, 캐시).
  - `searchPosts(q: string): Promise<PostsResult>` — `q.trim()` 빈 문자열이면 `{status:"ok", posts:[]}`; `.or(buildSearchFilter(q)).neq("slug", ABOUT_SLUG)`, 발행 글만, 최신순. `"use cache"` + `cacheLife("minutes")`.
  - `getAboutForEdit(): Promise<Pick<Post,"id"|"title"|"content"> | null>` — 서버(쿠키) 클라이언트, 캐시 없음, `src/app/admin/about/queries.ts`에 둔다.
  - 주제·보관함·이전/다음은 `getPublishedPosts()` 결과를 앱에서 거른다(25편 규모라 충분).
- [ ] **Step 1: 테스트** — 기존 테스트의 가짜 클라이언트 패턴으로: getPublishedPosts가 `neq("slug","about")` 호출; `getPublishedPost("about")` → null이고 `from` 미호출; `searchPosts("  ")` → 빈 결과, `from` 미호출; `searchPosts("a,b")` → `or`에 `buildSearchFilter("a,b")` 전달; 클라이언트 없음 → `unconfigured`.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: about-aware queries and search`

### Task 5: 디자인 토대 (글꼴, 색 토큰, 헤더, 다크 모드)

**Files:**
- Modify: `src/app/layout.tsx` (next/font: `Source_Serif_4`, `Noto_Serif_KR`, `Noto_Sans_KR`, `IBM_Plex_Mono`; metadata `title.default/template`에 `SITE_NAME`, RSS alternate `alternates.types["application/rss+xml"] = "/feed.xml"`)
- Modify: `src/app/globals.css` (`:root`/`.dark` 토큰을 Global Constraints 색으로, `--font-serif`, `--font-sans`, `--font-mono`; `--radius: 0`; 링크 밑줄 기본 스타일)
- Modify: `src/app/(blog)/layout.tsx` — 헤더(좌 `kilian.sh`, 우 `글 목록` `/archive`, `검색` `/search`, `소개` `/about`, 테마 토글), `max-w-[940px]`, 세리프 기본
- Create: `src/app/(blog)/site-header.test.tsx`
- [ ] **Step 1: 테스트** — 헤더 렌더 시 링크 4개(`kilian.sh`→`/`, `글 목록`→`/archive`, `검색`→`/search`, `소개`→`/about`) 존재.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현** (헤더는 `SiteHeader` 컴포넌트로 분리). 다크 색은 대비 계산으로 확인(흐림 텍스트 vs 배경 ≥ 4.5:1)하고 값은 css 주석에 대비 수치 기록.
- [ ] **Step 4:** `npm test && npm run build` → PASS.
- [ ] **Step 5: Commit** — `feat: mockup-12 type, colors and header`

### Task 6: 에디터 — 각주 노드, 코드 파일명, 태그 입력

**Files:**
- Create: `src/components/editor/footnote.ts`, `src/components/editor/footnote.test.ts`
- Create: `src/components/editor/code-block.ts` (CodeBlockLowlight 확장, `filename` 속성)
- Modify: `src/components/editor/rich-editor.tsx` (`value` 초기값 유지, 두 확장 등록, 에디터 본문 클래스 `post-body`), `src/components/editor/toolbar.tsx` (버튼 "각주"; 코드 블록 안일 때 "파일명")
- Modify: `src/app/admin/posts/new/post-form.tsx`, `post-form.test.tsx` (태그 입력란 `id="tags"`, 라벨 "태그", 도움말 "쉼표로 구분, 최대 10개", 제출 시 `parseTagInput`)

**Interfaces:**
- Produces (저장 HTML 계약, Task 7이 소비):
  - 각주: `<span data-footnote="" data-text="{escaped}"></span>` (inline, atom, attrs `{ text: string }`). 에디터 안에서는 `[주]` 같은 작은 표식으로 보임.
  - 코드 블록: `<pre data-filename="{escaped}"><code class="language-xxx">…</code></pre>` (`filename`이 비면 속성 생략).
- [ ] **Step 1: 테스트** — Tiptap `Editor`(jsdom)로 footnote 노드 삽입 후 `getHTML()`이 `data-footnote`와 `data-text="Retry & CB"`(이스케이프됨) 포함; HTML을 다시 파싱하면 `text` 복원; code-block에 filename 설정 시 `data-filename` 출력. post-form: 태그 `"Spring, MSA"` 입력 후 임시저장 → `savePost`가 `tags: ["Spring","MSA"]`로 호출.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** 각주/파일명 입력 UI는 간단한 텍스트 입력(브라우저 prompt 수준이면 충분, 빌더 재량).
- [ ] **Step 4:** `npm test` → PASS. **Step 5: Commit** — `feat(editor): footnotes, code filenames, tag input`

### Task 7: 본문 렌더링 — 여백 주석, 코드 figure, 복사

**Files:**
- Create: `src/lib/posts/render-html.ts`, `src/lib/posts/render-html.test.ts`
- Create: `src/components/post/post-body.tsx` (서버: `renderPostHtml` 결과를 `dangerouslySetInnerHTML`), `src/components/post/copy-code.tsx` (클라이언트: 컨테이너 클릭 위임으로 `[data-copy]` 버튼 처리, 클립보드 복사 후 2초간 "복사됨")
- Modify: `src/app/globals.css` (`.post-body` 스타일: 본문 타이포, h2/h3, 인용, 목록, 이미지, `.sidenote-row` 그리드 `minmax(0,640px) 220px` gap 48px ≥ 1024px, 미만은 한 열 + 주석이 문단 아래 작은 글씨; 코드 figure 위아래 1px 선, `.gutter` 줄번호, hljs 토큰은 keyword 굵게·comment 이탤릭 회색·나머지 상속)

**Interfaces:**
- Consumes: Task 6 HTML 계약.
- Produces: `renderPostHtml(html: string): string`
  - 각주에 문서 순서대로 1부터 번호. 최상위 `<p>…</p>` 안에 각주가 있으면 `<div class="sidenote-row"><p>…<sup class="fn-ref">N</sup>…</p><aside class="sidenotes"><p><b>N</b>{text}</p>…</aside></div>`.
  - `<p>` 밖(목록·인용·제목)의 각주는 그 자리에 `<sup class="fn-ref">N</sup><span class="sidenote-inline"><b>N</b>{text}</span>`.
  - `<pre>`는 `<figure class="code"><div class="code-scroll"><span class="gutter" aria-hidden="true">1\n2…</span><pre>…</pre></div><figcaption><span>{filename ?? 언어 이름 ?? ""}</span><button type="button" data-copy>복사하기</button></figcaption></figure>`. 줄 수 = code 텍스트의 `\n` 개수 + 1(끝 개행 하나는 제외).
  - 그 외 HTML은 그대로.
- [ ] **Step 1: 테스트** — 각주 2개가 든 문단 → `sidenote-row` 1개, aside에 `<b>1</b>`,`<b>2</b>`; 문단 두 개에 각주 하나씩 → 번호 1, 2; `<li>` 안 각주 → `sidenote-inline`; filename 있는 pre → figcaption에 파일명; 없고 `language-java` → `java`; 3줄 코드 → gutter `1\n2\n3`; 각주·코드 없는 HTML → 입력과 동일; `data-text`의 `&amp;`가 aside에 `&amp;`로 유지(이중 이스케이프 없음). copy-code: 버튼 클릭 시 `navigator.clipboard.writeText`가 해당 pre 텍스트로 호출.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현** (Tiptap 출력이 정형이므로 정규식 기반 변환 허용; 중첩 `<p>` 없음 전제를 주석으로 명시).
- [ ] **Step 4:** `npm test` → PASS. **Step 5: Commit** — `feat: sidenotes and code figures in post body`

### Task 8: 공개 페이지 — 홈, 주제, 글 상세(404), 소개, 보관함, 검색, not-found

**Files:**
- Create: `src/components/post/post-list.tsx` (날짜 `formatDotDate` 모노 + 제목 링크 목록), `src/components/post/topic-tabs.tsx` (`전체 N` + `countTags` 순, 선택 탭 `aria-current="page"`, 링크는 `topicHref`), `src/components/post/empty-state.tsx`
- Modify: `src/app/(blog)/page.tsx` (소개 문구 + `SITE_INTRO`, 글 수, 탭, 목록; 0편이면 탭 숨김 + "아직 발행된 글이 없습니다.")
- Create: `src/app/(blog)/topics/[tag]/page.tsx` (decode 후 정확 일치 필터, 0개면 `notFound()`; `generateStaticParams`는 태그 목록, 없으면 `[{ tag: "_" }]`)
- Modify: `src/app/(blog)/posts/[slug]/page.tsx` (제목, `formatDate · 태그 링크`, `PostBody`, 이전/다음 `findNeighbors` — 라벨 `{tag}의 이전 글`/`{tag}의 다음 글` 또는 `이전 글`/`다음 글`; older=이전, newer=다음)
- Create: `src/app/(blog)/about/page.tsx` (`getAboutPost`, 없으면 "소개 글을 준비 중입니다.")
- Create: `src/app/(blog)/archive/page.tsx` (`yearOf`로 연도별 그룹, 연도 내림차순)
- Create: `src/app/(blog)/search/page.tsx` (GET 폼 `<label for="q">검색어</label>`, `q` 없으면 안내, 결과 0 → `'{q}'에 대한 글이 없습니다.`; `searchParams`는 Suspense 안에서)
- Create: `src/app/(blog)/not-found.tsx` ("페이지를 찾을 수 없습니다" + 홈·보관함 링크)
- Create: `src/app/(blog)/pages.test.tsx`
- Modify: `src/app/(blog)/error.tsx` (새 톤)

**404 상태 요건 (스펙):** `/posts/[slug]`와 `/topics/[tag]`는 `generateStaticParams`(발행 slug 전부; 0개면 `[{ slug: "_" }]`)를 두고, 데이터 조회와 `notFound()`를 **Suspense 경계 밖, 페이지 최상위**에서 수행해 스트리밍 시작 전에 404가 결정되게 한다.

- [ ] **Step 1: 테스트** (`render(await Page(props))` 방식, 쿼리 모듈 mock) — 홈 0편 → 빈 상태 문구, 탭 없음; 홈 글 2개(태그 Spring/Kafka) → 탭 `전체 2`, `Spring 1`, `Kafka 1`, 링크 `/topics/Spring`; 주제 `C%23` → `C#` 태그 글만; 없는 태그 → `notFound` 호출; 글 상세 이전/다음 라벨 `Spring의 이전 글`; 보관함 2025·2026 그룹 순서; 검색 결과 0 → 문구; about 없음 → 준비 중 문구.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.**
- [ ] **Step 4:** `npm test && npm run build` → PASS.
- [ ] **Step 5: 404 상태 검증** — `npm run build && npm run start` 후 `curl -s -o /dev/null -w "%{http_code}" localhost:3000/posts/does-not-exist`, `/topics/does-not-exist`, `/no-such-page` → Expected: 모두 `404`. **404가 아니면 여기서 멈추고** 이유(어떤 경계에서 스트리밍이 시작되는지)와 대안을 사용자에게 보고한다(스펙 규칙). 우회 구현으로 넘어가지 않는다.
- [ ] **Step 6: Commit** — `feat: topic, about, archive, search and 404 pages`

### Task 9: RSS, 관리자 소개 수정, 관리자·로그인 톤 정리

**Files:**
- Create: `src/app/feed.xml/route.ts` (`GET`: `getPublishedPosts()` 최신 20개 → `buildRss(…, SITE_URL)`, `Content-Type: application/rss+xml; charset=utf-8`; 미설정/에러/0편 → item 없는 유효 피드, 200)
- Create: `src/app/feed.xml/route.test.ts`
- Create: `src/app/admin/about/page.tsx`, `src/app/admin/about/about-form.tsx` (`getAboutForEdit`로 초기값, `RichEditor value`, 제목 입력, "저장" → `saveAbout` → `/about`으로 이동; 태그·주소 입력 없음)
- Create: `src/app/admin/about/about-form.test.tsx`
- Modify: `src/app/admin/page.tsx` ("소개 수정" 링크 `/admin/about`), `src/app/admin/layout.tsx` (nav에 "소개 수정"), `src/app/login/page.tsx` 및 관리자 화면 — 새 글꼴·색 톤, 둥근 카드 제거(구조 변경 최소)
- [ ] **Step 1: 테스트** — route: 글 1개 → 200, content-type rss, 본문에 `<link>https://kilian.sh/posts/{slug}</link>`; `unconfigured` → 200 + item 없음. about-form: 초기 제목·본문 채워짐, 저장 → `saveAbout` 호출 후 `router.push("/about")`.
- [ ] **Step 2: 실패 확인** → FAIL. **Step 3: 구현.** **Step 4:** `npm test && npm run build` → PASS.
- [ ] **Step 5: Commit** — `feat: rss feed and about editor`

### Task 10: 전체 검증과 마무리

**Files:**
- Modify: `README.md` (태그 마이그레이션 실행, 소개 수정 위치, RSS 주소 안내)
- [ ] **Step 1: 전체 게이트** — `npm run lint && npm run typecheck && npm test && npm run test:db && npm run build` → Expected: 모두 통과.
- [ ] **Step 2: 스모크(빈 DB 또는 미설정 env)** — `npm run start` 후 `/`, `/archive`, `/search`, `/search?q=a,b`, `/about`, `/feed.xml`, `/topics/C%23` 상태 코드 확인 → Expected: 200(주제 없는 태그는 404), 서버 로그에 에러 없음.
- [ ] **Step 3: 화면 확인** — run 스킬(또는 브라우저)로 홈·글 상세(각주·코드 포함 샘플 글)·다크 모드 스크린샷을 시안 12와 비교. 차이는 고치거나 기록.
- [ ] **Step 4: Commit** — `docs: readme for tags, about editor and rss`
