# 개인 블로그 프로젝트 세팅 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Next.js + Supabase + Tiptap 기반 블로그의 실행 가능한 뼈대(스타일, 상태관리, 인증 보호, 에디터, DB 스키마)를 세팅한다.

**Architecture:** Next.js App Router 단일 프로젝트. 공개 페이지는 서버 컴포넌트가 Supabase에서 직접 읽고, 쓰기는 Server Actions. 클라이언트 측 서버 데이터는 TanStack Query, UI 상태는 Zustand. `/admin`은 Next 16 `proxy.ts`(구 middleware)에서 세션 확인 후 보호.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, next-themes, Tiptap v3, TanStack Query v5, Zustand v5, react-hook-form, zod v4, Supabase(@supabase/ssr), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-09-blog-setup-design.md`

## Global Constraints
- 패키지 매니저: npm. 소스는 `src/` 아래, import alias `@/*`.
- TypeScript strict. TS 7이 Next 16과 충돌하면 5.x 최신으로 고정.
- 환경 변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (그 외 키는 커밋 금지, `.env.local`은 gitignore).
- Supabase 키가 없어도 `npm run dev`, `npm run build`, `npm run lint`, `npm test`는 통과해야 한다.
- 데이터 모델·RLS는 spec의 "데이터 모델 초안" 그대로.

## Review Focus
- Supabase env 미설정 상태로 `/admin` 접근 → 크래시가 아니라 `/login`으로 리다이렉트 (Task 3 테스트).
- 한글 제목의 slug 생성 → 빈 문자열이 되지 않아야 함 (Task 5 `slugify` 테스트).
- 빈 본문/빈 제목 저장 시도 → zod 검증 에러, DB 호출 없음 (Task 5 테스트).
- 다크 모드 새로고침 시 깜빡임/하이드레이션 경고 없음 (Task 2: `suppressHydrationWarning` + `attribute="class"`).
- 에디터는 서버 렌더 시 하이드레이션 불일치 없음 (Task 5: `immediatelyRender: false`).

---

### Task 1: 프로젝트 스캐폴드와 품질 도구

**Files:** 프로젝트 루트 전체(create-next-app), `.prettierrc`, `vitest.config.mts`, `vitest.setup.ts`, `src/lib/utils.test.ts`

**Interfaces:**
- Produces: `npm run dev|build|lint|test|format` 스크립트, Vitest(jsdom) 환경

- [ ] **Step 1:** 빈 폴더에 생성 (docs 폴더는 임시로 옮긴 뒤 복원): `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --turbopack --import-alias "@/*" --use-npm --yes`
- [ ] **Step 2:** `git init`, 개발 의존성 설치: `prettier prettier-plugin-tailwindcss vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event vite-tsconfig-paths`. `package.json` scripts에 `"test": "vitest run"`, `"format": "prettier --write ."` 추가.
- [ ] **Step 3:** 스모크 테스트 `src/lib/utils.test.ts`: `expect(1 + 1).toBe(2)` 수준 → `npm test` PASS.
- [ ] **Step 4:** `npm run build && npm run lint` 통과 확인.
- [ ] **Step 5:** Commit `chore: scaffold Next.js project with tooling` (spec/plan 문서 포함).

### Task 2: 스타일 시스템과 클라이언트 상태 Provider

**Files:**
- Create: `src/components/providers.tsx`, `src/components/theme-toggle.tsx`, `src/stores/ui-store.ts`, `src/stores/ui-store.test.ts`, `src/components/theme-toggle.test.tsx`
- Modify: `src/app/layout.tsx`, `src/app/globals.css`

**Interfaces:**
- Produces: `<Providers>` (ThemeProvider + QueryClientProvider), `useUiStore` with `{ isSidebarOpen: boolean; toggleSidebar(): void }`, `cn()` from `@/lib/utils` (shadcn)

- [ ] **Step 1:** 설치: `next-themes @tanstack/react-query @tanstack/react-query-devtools zustand @tailwindcss/typography`; `npx shadcn@latest init -d`; `npx shadcn@latest add button input label card dropdown-menu sonner`. `globals.css`에 `@plugin "@tailwindcss/typography";`.
- [ ] **Step 2:** 실패 테스트 작성:
  - `ui-store.test.ts`: 초기 `isSidebarOpen === false`, `toggleSidebar()` 후 `true`.
  - `theme-toggle.test.tsx`: `ThemeProvider`로 감싼 `<ThemeToggle />` 렌더 시 `getByRole('button', { name: /테마 전환/ })` 존재.
- [ ] **Step 3:** `npm test` → FAIL 확인.
- [ ] **Step 4:** 구현. `Providers`는 `"use client"`, QueryClient는 `useState`로 1회 생성(`staleTime: 60_000`), ThemeProvider `attribute="class" defaultTheme="system" enableSystem`. `layout.tsx`의 `<html lang="ko" suppressHydrationWarning>`로 감싸고 `<Toaster />` 포함.
- [ ] **Step 5:** `npm test && npm run build` PASS.
- [ ] **Step 6:** Commit `feat: add tailwind/shadcn theming and client state providers`.

### Task 3: Supabase 연결과 관리자 경로 보호

**Files:**
- Create: `src/lib/supabase/env.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`, `src/lib/auth/guard.ts`, `src/lib/auth/guard.test.ts`, `src/app/login/page.tsx`, `src/app/login/actions.ts`, `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `.env.example`

**Interfaces:**
- Produces:
  - `getSupabaseEnv(): { url: string; anonKey: string } | null` (미설정 시 null)
  - `createClient(): Promise<SupabaseClient>` in `server.ts`; `createClient(): SupabaseClient` in `client.ts`
  - `updateSession(request: NextRequest): Promise<NextResponse>` in `lib/supabase/proxy.ts`
  - `resolveAdminRedirect(pathname: string, isLoggedIn: boolean): string | null` — `/admin*`이고 비로그인 → `"/login?next=" + encodeURIComponent(pathname)`, 그 외 null
  - Server actions `signIn(formData)`, `signOut()` in `login/actions.ts`

- [ ] **Step 1:** 설치 `@supabase/supabase-js @supabase/ssr react-hook-form zod @hookform/resolvers`.
- [ ] **Step 2:** 실패 테스트 `guard.test.ts`:
  - `resolveAdminRedirect('/admin', false)` → `'/login?next=%2Fadmin'`
  - `resolveAdminRedirect('/admin/posts/new', true)` → `null`
  - `resolveAdminRedirect('/', false)` → `null`
  - `resolveAdminRedirect('/administrator', false)` → `null` (경계: `/admin` 또는 `/admin/`로 시작할 때만)
- [ ] **Step 3:** FAIL 확인 → 구현 → PASS.
- [ ] **Step 4:** `@supabase/ssr` 공식 Next.js 패턴대로 server/client/proxy 구현. `updateSession`은 env가 null이면 Supabase 호출 없이 비로그인으로 간주해 `resolveAdminRedirect` 적용. `src/proxy.ts` matcher는 정적 파일·이미지 제외.
- [ ] **Step 5:** `/login`: 이메일+비밀번호 폼(react-hook-form + zod: email 형식, password min 6), 실패 시 sonner 토스트. `admin/layout.tsx`는 서버에서 한 번 더 `getUser()` 확인 후 미로그인 시 `redirect('/login')`, 상단에 로그아웃 버튼.
- [ ] **Step 6:** `.env.example`에 두 변수. `npm test && npm run build` PASS, env 없이 `npm run dev` 후 `curl -sI localhost:3000/admin`이 `/login?next=%2Fadmin`으로 리다이렉트.
- [ ] **Step 7:** Commit `feat: wire supabase auth and protect admin routes`.

### Task 4: DB 스키마와 RLS 마이그레이션

**Files:** `supabase/config.toml`(`npx supabase init`), `supabase/migrations/20261209000000_init.sql`, `src/types/database.ts`

**Interfaces:**
- Produces: 테이블 `profiles`, `posts`, `comments`, 버킷 `post-images`, SQL 함수 `public.is_admin(): boolean`; TS 타입 `Post`, `Comment`, `Profile`

- [ ] **Step 1:** `npx supabase init` (CLI는 npx로, 전역 설치 안 함).
- [ ] **Step 2:** 마이그레이션 작성: spec 컬럼 그대로. `posts.status` check(`draft`,`published`), `slug unique`, `updated_at` 트리거, `auth.users` insert 시 `profiles` 생성 트리거(role 기본 `user`), `is_admin()` security definer. RLS 정책은 spec RLS 항목 그대로. Storage 버킷 `post-images` public read, insert/update/delete는 `is_admin()`.
- [ ] **Step 3:** `src/types/database.ts`에 테이블 Row 타입 수기 작성(추후 `supabase gen types`로 대체 가능하다고 주석).
- [ ] **Step 4:** 검증: Docker가 있으면 `npx supabase db reset`로 적용 성공 확인, 없으면 건너뛰었다고 기록. `npm run build` PASS.
- [ ] **Step 5:** Commit `feat: add initial schema with RLS`.

### Task 5: Tiptap 에디터와 글 작성 화면

**Files:**
- Create: `src/components/editor/rich-editor.tsx`, `src/components/editor/toolbar.tsx`, `src/lib/posts/schema.ts`, `src/lib/posts/schema.test.ts`, `src/lib/posts/slugify.ts`, `src/lib/posts/slugify.test.ts`, `src/app/admin/posts/new/page.tsx`, `src/app/admin/posts/actions.ts`, `src/app/(blog)/page.tsx`, `src/app/(blog)/posts/[slug]/page.tsx`
- Modify: 기본 `src/app/page.tsx` 삭제 (`(blog)/page.tsx`로 대체)

**Interfaces:**
- Consumes: `createClient()` (server), `Post` 타입, `cn()`
- Produces:
  - `slugify(title: string): string`
  - `postInputSchema` (zod): `{ title: string(1..200, trim), slug: string(정규식 /^[a-z0-9가-힣]+(?:-[a-z0-9가-힣]+)*$/), content: unknown(Tiptap JSON), contentHtml: string(min 1, '<p></p>' 거부), status: 'draft'|'published' }`
  - `<RichEditor value?: JSONContent; onChange(json: JSONContent, html: string): void />`
  - `savePost(input: PostInput): Promise<{ ok: true; slug: string } | { ok: false; error: string }>`

- [ ] **Step 1:** 설치 `@tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-image @tiptap/extension-placeholder @tiptap/extension-code-block-lowlight lowlight` (Tiptap v3에서 Link는 StarterKit 포함 여부 확인 후 필요시 추가).
- [ ] **Step 2:** 실패 테스트:
  - `slugify('Hello World!')` → `'hello-world'`; `slugify('  안녕 하세요  ')` → `'안녕-하세요'`; `slugify('!!!')` → 빈 문자열 대신 `'post-'`로 시작하는 값.
  - `postInputSchema.safeParse({ ...valid, title: '' }).success === false`; `contentHtml: '<p></p>'` → false; 유효 입력 → true.
- [ ] **Step 3:** FAIL → 구현 → PASS.
- [ ] **Step 4:** `RichEditor`: `"use client"`, `useEditor({ immediatelyRender: false, extensions: [StarterKit, Image, Placeholder, CodeBlockLowlight] })`, 본문에 `prose dark:prose-invert` 적용. 툴바: 굵게, 기울임, H2, H3, 목록, 인용, 코드블록, 링크, 이미지(URL 입력).
- [ ] **Step 5:** `savePost`: `"use server"`, zod 검증 실패 시 Supabase 호출 없이 `{ ok:false }`, env 없으면 `{ ok:false, error:'Supabase 설정이 필요합니다' }`. 성공 시 `revalidatePath('/')`.
- [ ] **Step 6:** `/admin/posts/new`: 제목 입력(입력 시 slug 자동 채움, 수정 가능), RichEditor, 임시저장/발행 버튼, 결과 토스트. 공개 `(blog)/page.tsx`는 published 글 목록, `posts/[slug]`는 `content_html`을 `prose`로 렌더. env 없으면 "Supabase를 연결하세요" 안내 표시(크래시 금지).
- [ ] **Step 7:** `npm test && npm run lint && npm run build` PASS. dev 서버로 `/` 200 확인.
- [ ] **Step 8:** Commit `feat: add tiptap editor and post creation flow`.

### Task 6: README 설정 안내

**Files:** `README.md`

- [ ] **Step 1:** 작성: 스택 표, 실행 명령, Supabase 설정 절차(프로젝트 생성 → URL/anon key를 `.env.local` → 마이그레이션 SQL 실행 → Auth에서 관리자 계정 생성 → `update profiles set role='admin' where id=...`), 폴더 구조, 다음 단계(댓글 UI, 소셜 로그인 GitHub/Google, 태그, RSS, Vercel 배포).
- [ ] **Step 2:** 최종 확인 `npm test && npm run lint && npm run build`.
- [ ] **Step 3:** Commit `docs: add setup guide`.
