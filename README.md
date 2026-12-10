# kilian.sh

브라우저 에디터로 글을 쓰고 고치는 개인 블로그입니다.

## 스택

| 영역 | 선택 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, Cache Components, Turbopack) + React 19 + TypeScript |
| CSS | Tailwind CSS v4, shadcn/ui (base-nova, Base UI), next-themes(다크 모드), @tailwindcss/typography |
| 에디터 | Tiptap v3 (StarterKit, 이미지, 코드블록 + 파일명, 여백 각주, placeholder) |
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
npm run mcp:blog   # MCP 서버 (보통 Claude Code가 직접 실행)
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
   이미 실행한 파일은 건너뛰고, 새로 추가된 파일만 순서대로 실행하면 됩니다. (예: 댓글 답글용 `..._comment_replies.sql`)
   (Supabase CLI를 쓴다면 `npx supabase link` 후 `npx supabase db push`)
4. **Authentication → Users → Add user**로 관리자 계정을 만듭니다. 이메일은 **관리자가 쓰는 구글 계정 주소**로 하세요. 사이트에는 구글로만 로그인하고(같은 이메일이면 같은 계정으로 연결됩니다), 비밀번호는 MCP 글쓰기 도구(`BLOG_ADMIN_EMAIL`/`BLOG_ADMIN_PASSWORD`)만 씁니다.
5. SQL Editor에서 그 계정을 관리자로 지정합니다.
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = '내-이메일@example.com');
   ```
6. **Authentication → Sign In / Providers**의 "Allow new users to sign up"은 **켜 둡니다.** 독자가 구글로 처음 로그인할 때 계정이 만들어져야 댓글을 쓸 수 있습니다. 관리자 화면은 role로 막혀 있습니다.
7. 개발 서버를 다시 시작하고 `/login`에서 구글로 로그인한 뒤 `/admin/posts/new`에서 글을 씁니다.

선택: `npx supabase gen types typescript --linked > src/types/database.ts`로 DB 타입을 자동 생성 타입으로 바꿀 수 있습니다.

## 구조

```
src/
  app/
    (blog)/              공개 영역: 홈, posts/[slug], topics/[tag], archive, search, about, 404
    admin/               관리자: 대시보드, posts/new, about (proxy 로그인 확인 + AdminGate 관리자 role 확인)
    api/revalidate/      관리자 토큰으로 글 캐시 비우기 (MCP용)
    og/posts/[slug]/     글 미리보기 이미지
    sitemap.ts, robots.ts, opengraph-image.tsx
    feed.xml/            RSS 2.0 피드
    login/               로그인 화면과 signIn/signOut 액션
  components/
    ui/                  shadcn 컴포넌트
    editor/              Tiptap 에디터, 툴바, 각주·코드블록 확장
    post/                글 본문(여백 주석, 코드 figure, 복사), 글 목록, 주제 탭
  lib/
    auth/                관리자 경로 보호, 안전한 리다이렉트, 로그인 스키마
    posts/               slug, 입력 스키마, 조회·저장 함수, 태그·이전/다음·검색 규칙, 본문 HTML 후처리
    posts/markdown/      마크다운 ↔ 에디터 문서 변환 (MCP용)
    mcp/                 MCP 도구 로직
    seo/                 메타데이터, JSON-LD, 미리보기 이미지
    supabase/            server/client/public 클라이언트, proxy 세션 갱신
  stores/                Zustand 스토어
  proxy.ts               Next 16 proxy (구 middleware)
mcp/blog/server.mts     Claude Code용 MCP 서버 (stdio)
supabase/
  migrations/            스키마와 RLS
  tests/rls.check.mjs    PGlite RLS 검증
```

## 글쓰기

- **태그**: 새 글 화면의 "태그"에 쉼표로 구분해 적습니다(최대 10개, 각 30자). 이미 있는 태그와 대소문자만 다르면 기존 표기로 저장됩니다. **첫 번째 태그**가 글 하단 이전/다음 글의 기준입니다.
- **여백 주석**: 툴바의 "각주" 버튼으로 문장 뒤에 주석을 넣습니다(텍스트만). 주석은 그 문장이 있는 문단 바로 아래에 표시됩니다.
- **코드 파일명**: 코드블록 안에서 "코드 파일명" 버튼으로 파일명을 적으면 코드 아래 캡션에 나옵니다. 비우면 언어 이름이 나옵니다.
- **목차**: 소제목(h2)이 2개 이상인 글은 넓은 화면(1360px 이상)에서 본문 오른쪽에 목차가 붙습니다. h3는 들여써서 보이고, 읽고 있는 절이 표시됩니다.
- **초안 미리보기**: `/preview/<slug>`에서 초안을 공개 글과 같은 모습으로 봅니다. 관리자만 볼 수 있고(로그아웃 상태면 로그인으로 이동), 검색엔진에는 노출되지 않습니다. 관리자 대시보드(`/admin`)의 초안 목록에서 바로 열 수 있고, MCP의 `create_post`·`update_post`도 미리보기 주소를 알려 줍니다.
- **소개 페이지**: 관리자 → "소개 수정"(`/admin/about`)에서 씁니다. 주소 `about`은 소개 전용이라 일반 글 주소로 쓸 수 없습니다.
- **RSS**: `/feed.xml` (최근 20개). 사이트 주소는 기본 `https://kilian.sh`이고 `NEXT_PUBLIC_SITE_URL`로 바꿀 수 있습니다.
- **홈 소개 문구**: `src/lib/site.ts`의 `SITE_INTRO`를 고칩니다.

## MCP로 글쓰기 (Claude Code)

Claude Code에서 "이 내용으로 블로그 초안 써 줘"처럼 말하면 글을 만들고 고칠 수 있습니다. 서버는 내 컴퓨터에서 돌고(`mcp/blog/server.mts`), 관리자 계정으로 Supabase에 로그인해서 웹 관리자와 같은 규칙으로 저장합니다.

1. 의존성을 설치하고(`npm install`), `.env.local`에 관리자 계정을 넣습니다. git에 올라가지 않습니다. 배포 환경 변수에는 넣지 마세요. `NEXT_PUBLIC_SITE_URL`을 localhost로 두면 운영 사이트 캐시가 비워지지 않으니 비워 두세요.
   ```bash
   BLOG_ADMIN_EMAIL=...
   BLOG_ADMIN_PASSWORD=...
   ```
2. Claude Code에 연결합니다. 둘 중 하나를 고릅니다.
   - **이 프로젝트에서만**: 이 폴더에서 Claude Code를 열면 `.mcp.json`의 `blog` 서버를 쓸지 묻습니다. 승인하면 끝입니다.
   - **어느 폴더에서나(전역)**: 한 번 등록합니다. 경로는 이 저장소 위치로 바꿉니다.
     ```bash
     claude mcp add --scope user blog -- npm run --silent --prefix /path/to/blog mcp:blog
     claude mcp list                          # blog가 보이면 등록됨
     claude mcp remove --scope user blog      # 지울 때
     ```
     서버는 어디서 실행되든 저장소의 `.env.local`을 읽습니다. 저장소 폴더 안에서는 `.mcp.json`의 같은 이름 서버도 보이니, 그때 묻는 승인은 거절해도 됩니다.

   연결 후 Claude Code에서 `/mcp`로 `blog`가 연결됐는지 확인하고, "블로그 글 목록 보여줘"로 시험합니다. 계정 정보가 없거나 틀리면 그 내용이 오류로 나옵니다.
3. 글을 공개해도 바로 사이트에 보이도록, 저장 후 사이트의 `/api/revalidate`를 호출해 캐시를 비웁니다. 그래서 사이트(`NEXT_PUBLIC_SITE_URL`, 기본 `https://kilian.sh`)에 이 기능이 배포되어 있어야 합니다. 실패해도 글은 저장되고 "반영이 늦을 수 있음" 경고가 나옵니다.

| 도구 | 하는 일 |
|---|---|
| `list_posts`, `list_tags` | 글 목록, 쓰고 있는 태그 |
| `get_post` | 글을 마크다운으로 읽기 (고치기 전에 먼저 읽습니다) |
| `create_post` | 새 글. 기본은 **초안**, `publish: true`면 바로 공개 |
| `update_post` | **초안**만 고치기 |
| `update_published_post` | **공개된 글** 고치기 (바로 반영) |
| `publish_post` | 초안 공개 |
| `get_about`, `update_about` | 소개 페이지 읽기/쓰기 (쓰면 바로 반영) |
| `upload_image` | 내 컴퓨터의 이미지(png·jpg·gif·webp, 10MB 이하)를 `post-images/<slug>/`에 올리고 주소를 돌려줌. 같은 이름은 덮어쓰지 않고 번호를 붙임 |

**사이트를 바로 바꾸는 도구** `create_post`(publish 옵션 때문에), `update_published_post`, `publish_post`, `update_about`는 Claude Code의 "항상 허용"에 넣지 마세요. 그래야 실행할 때마다 확인을 받습니다. 나머지는 허용해도 됩니다.

마크다운 표기:
- 여백 주석: `문장^[주석 내용]` (주석 안의 `]`는 `\]`)
- 코드 파일명: ```` ```java title="A.java" ````
- 이미지: URL로 넣습니다 (`![설명](https://...)`). 내 컴퓨터의 그림은 `upload_image`로 먼저 올리면 주소를 돌려줍니다. 저장소가 공개라서 초안의 그림도 주소를 알면 볼 수 있습니다. SVG는 스크립트가 들어갈 수 있어 받지 않습니다.
- 표와 HTML은 에디터에 없어서 텍스트로 들어가고 경고가 나옵니다. 밑줄은 마크다운으로 못 옮겨 글자만 남습니다.

## SEO

- `/sitemap.xml`(홈, 글 목록, 소개, 공개 글, 주제), `/robots.txt`(`/admin`, `/login`, `/preview`, `/search` 제외)를 자동으로 만듭니다.
- 페이지마다 대표 주소(canonical), 링크 미리보기(Open Graph, Twitter 카드)를 넣고, 글에는 검색엔진용 글 정보(JSON-LD `BlogPosting`)를 넣습니다. 검색 결과 페이지는 검색엔진에 노출하지 않습니다.
- 미리보기 이미지: 사이트 기본은 `/opengraph-image`, 글마다 `/og/posts/<slug>`에서 제목으로 만들어집니다.
- **Google Search Console**: 속성을 추가하고 HTML 태그 방식의 `content` 값을 `GOOGLE_SITE_VERIFICATION` 환경 변수(Vercel)에 넣어 배포한 뒤 확인합니다. 그다음 **Sitemaps** 메뉴에 `sitemap.xml`을 제출합니다.

## 구글 로그인

로그인 화면의 "구글로 로그인"은 Supabase Auth의 Google 로그인을 씁니다. 관리자와 독자가 같은 버튼을 쓰고, 관리자인지는 `profiles.role`로 구분합니다. 처음 로그인한 구글 계정은 일반 사용자(`user`)로 만들어집니다.

켜는 방법:

1. Supabase 대시보드 → Authentication → Sign In / Providers → **Google**을 엽니다. 화면에 나오는 **Callback URL**을 복사해 둡니다.
2. [Google Cloud Console](https://console.cloud.google.com/) → API 및 서비스 → OAuth 동의 화면을 만들고(외부, 앱 이름·지원 이메일), 사용자 인증 정보 → **OAuth 클라이언트 ID**(웹 애플리케이션)를 만듭니다.
   - 승인된 리디렉션 URI: 1번에서 복사한 Callback URL
3. 만들어진 클라이언트 ID와 클라이언트 보안 비밀번호를 Supabase의 Google 설정에 넣고 켭니다.
4. Supabase → Authentication → URL Configuration → **Redirect URLs**에 사이트의 콜백 주소를 추가합니다.
   - `http://localhost:3000/auth/callback`
   - `https://kilian.sh/auth/callback`

관리자 계정과 같은 이메일의 구글 계정으로 로그인하면, Supabase가 같은 사용자로 묶어 관리자 권한이 그대로 유지됩니다(이메일이 인증된 경우).

## 댓글

공개된 글 아래에 댓글이 붙습니다.

- 누구나 읽을 수 있고, 구글로 로그인한 사람만 씁니다(1~2000자, 일반 텍스트, 줄바꿈 유지).
- 답글은 한 단계까지입니다. 답글에는 다시 답글을 달 수 없습니다.
- 본인 댓글과, 관리자는 모든 댓글을 지울 수 있습니다. 답글이 달린 댓글은 "삭제된 댓글입니다"로 남고, 마지막 답글이 지워지면 함께 사라집니다.
- 관리자가 쓴 댓글에는 "글쓴이" 표시가 붙습니다.
- 댓글 목록은 글처럼 캐시되고, 사이트에서 쓰거나 지우면 바로 갱신됩니다. Supabase 대시보드에서 직접 지운 댓글은 캐시가 만료될 때(15분 안팎)까지 보일 수 있습니다.
- 규칙은 DB가 강제합니다(`..._comment_replies.sql`의 트리거와 `delete_comment` 함수).
- 한 사람이 1분에 5개, 24시간에 30개까지만 쓸 수 있습니다(관리자 제외, `..._comment_rate_limit.sql`).
- 작성자는 자기 댓글의 본문을 고칠 수 있고 "(수정됨)"이 붙습니다. 관리자도 남의 댓글은 고칠 수 없습니다(`..._comment_edit.sql`).

### 새 댓글 메일 알림

독자가 댓글이나 답글을 쓰면 [Resend](https://resend.com)로 메일을 보냅니다(관리자 본인 댓글은 제외). 환경변수가 없으면 꺼져 있습니다.

1. Resend에 가입하고 **API Keys → Create API Key**(Sending access)로 키를 만듭니다.
2. Vercel → Project → Settings → Environment Variables에 넣습니다. 키는 대화창이나 코드에 붙여 넣지 않습니다.
   - `RESEND_API_KEY`: 만든 키
   - `COMMENT_NOTIFY_TO`: 알림 받을 주소. 기본 발신 주소(`onboarding@resend.dev`)로는 **Resend 가입 이메일로만** 보낼 수 있습니다.
   - `COMMENT_NOTIFY_FROM`(선택): Resend에서 도메인을 인증했다면 `kilian.sh <noreply@kilian.sh>`처럼 바꿉니다.
3. 다시 배포하면 켜집니다. 메일 발송은 응답을 보낸 뒤에 해서, 실패해도 댓글 작성에는 영향이 없습니다.

## 권한 규칙 (RLS)

- 발행된 글은 누구나 읽을 수 있고, 임시저장 글은 관리자만 봅니다.
- 글 작성, 수정, 삭제와 이미지 업로드(`post-images` 버킷)는 관리자만 할 수 있습니다.
- 댓글은 로그인한 사용자가 발행된 글에만 쓸 수 있고, 작성자 본인이나 관리자만 지울 수 있습니다.
- 사용자는 자기 `display_name`, `avatar_url`만 바꿀 수 있습니다. `role`은 SQL Editor에서만 바꿉니다.

## 다음 단계

- 글 목록 관리와 수정 화면 (`/admin/posts/[id]/edit`). 지금은 새 글 작성 화면에서 임시저장 → 다시 저장 → 발행까지만 됩니다.
- 에디터에서 이미지 파일 업로드 (현재는 이미지 URL 입력)
- 댓글 UI, GitHub/Google 소셜 로그인 (Supabase Auth → Providers에서 활성화)
- Vercel 배포 (환경 변수 두 개 설정)
