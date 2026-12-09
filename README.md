# 블로그

브라우저 에디터로 글을 쓰고 고치는 개인 블로그입니다.

## 스택

| 영역 | 선택 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, Cache Components, Turbopack) + React 19 + TypeScript |
| CSS | Tailwind CSS v4, shadcn/ui (base-nova, Base UI), next-themes(다크 모드), @tailwindcss/typography |
| 에디터 | Tiptap v3 (StarterKit, 이미지, 코드블록 하이라이트, placeholder) |
| 상태관리 | 서버 컴포넌트 직접 조회 + Server Actions, TanStack Query v5(클라이언트 서버 데이터), Zustand v5(UI 상태) |
| 폼과 검증 | react-hook-form, zod v4 |
| 백엔드 | Supabase (Postgres, Auth, Storage), `@supabase/ssr` |
| 테스트 | Vitest + Testing Library, PGlite 기반 RLS 검증 |

## 실행

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 단위/컴포넌트 테스트
npm run test:db    # DB 마이그레이션 + RLS 권한 검증 (Docker 불필요)
npm run lint
npm run typecheck
npm run build
```

Supabase를 연결하지 않아도 실행됩니다. 이때 홈에는 연결 안내가 뜨고, `/admin`은 로그인 페이지로 이동합니다.

## Supabase 연결

1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다.
2. 상단 **Connect → App Frameworks → Next.js**(또는 **Project Settings → API Keys**)에서 Project URL과 publishable(anon) key를 복사해 `.env.local`을 만듭니다. secret/service_role 키는 넣지 않습니다.
   ```bash
   cp .env.example .env.local
   # NEXT_PUBLIC_SUPABASE_URL=...
   # NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
3. **SQL Editor**에서 `supabase/migrations/`의 SQL 파일을 **이름 순서대로** 모두 실행합니다.
   (`..._init.sql` → `..._grants.sql` → `..._tags.sql`. 최근 프로젝트는 테이블 권한을 자동으로 주지 않아서 grants가 꼭 필요합니다)
   이미 앞의 두 파일을 실행한 프로젝트라면 새로 추가된 `..._tags.sql`만 실행하면 됩니다.
   (Supabase CLI를 쓴다면 `npx supabase link` 후 `npx supabase db push`)
4. **Authentication → Users → Add user**로 관리자 계정(이메일/비밀번호)을 만듭니다.
5. SQL Editor에서 그 계정을 관리자로 지정합니다.
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = '내-이메일@example.com');
   ```
6. **Authentication → Sign In / Providers**에서 "Allow new users to sign up"을 끕니다. (관리자 화면은 role로 막혀 있지만, 불필요한 가입은 막아 둡니다)
7. 개발 서버를 다시 시작하고 `/login`으로 로그인한 뒤 `/admin/posts/new`에서 글을 씁니다.

선택: `npx supabase gen types typescript --linked > src/types/database.ts`로 DB 타입을 자동 생성 타입으로 바꿀 수 있습니다.

## 구조

```
src/
  app/
    (blog)/              공개 영역: 홈(글 목록), posts/[slug]
    admin/               관리자: 대시보드, posts/new (proxy 로그인 확인 + AdminGate 관리자 role 확인)
    login/               로그인 화면과 signIn/signOut 액션
  components/
    ui/                  shadcn 컴포넌트
    editor/              Tiptap 에디터와 툴바
  lib/
    auth/                관리자 경로 보호, 안전한 리다이렉트, 로그인 스키마
    posts/               slug 생성, 입력 스키마, 캐시되는 조회 함수
    supabase/            server/client/public 클라이언트, proxy 세션 갱신
  stores/                Zustand 스토어
  proxy.ts               Next 16 proxy (구 middleware)
supabase/
  migrations/            스키마와 RLS
  tests/rls.check.mjs    PGlite RLS 검증
```

## 권한 규칙 (RLS)

- 발행된 글은 누구나 읽을 수 있고, 임시저장 글은 관리자만 봅니다.
- 글 작성, 수정, 삭제와 이미지 업로드(`post-images` 버킷)는 관리자만 할 수 있습니다.
- 댓글은 로그인한 사용자가 발행된 글에만 쓸 수 있고, 작성자 본인이나 관리자만 지울 수 있습니다.
- 사용자는 자기 `display_name`, `avatar_url`만 바꿀 수 있습니다. `role`은 SQL Editor에서만 바꿉니다.

## 다음 단계

- 글 목록 관리와 수정 화면 (`/admin/posts/[id]/edit`). 지금은 새 글 작성 화면에서 임시저장 → 다시 저장 → 발행까지만 됩니다.
- 에디터에서 이미지 파일 업로드 (현재는 이미지 URL 입력)
- 댓글 UI, GitHub/Google 소셜 로그인 (Supabase Auth → Providers에서 활성화)
- 태그, 검색, RSS, sitemap, OG 이미지
- Vercel 배포 (환경 변수 두 개 설정)
