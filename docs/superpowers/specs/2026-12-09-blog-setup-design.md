# 개인 블로그 프로젝트 세팅 설계

작성일: 2026-12-09

## 목적
- 직접 운영하는 개인 블로그를 만든다.
- 글은 마크다운이 아니라 **브라우저 안의 에디터에서 서식을 보면서** 쓰고 고친다.
- 관리자 로그인과 댓글 기능을 둔다.
- 이번 작업 범위는 **스택 선정과 프로젝트 세팅**이다. 블로그 기능 전체를 완성하는 작업이 아니다.

## 접근 방식
| 안 | 내용 | 판단 |
|---|---|---|
| **A. Next.js 풀스택 + Supabase + Tiptap** | 서버 렌더링, 원하는 대로 만드는 관리자 화면 | **선택**: 검색 노출에 유리하고, 스택을 직접 고를 수 있다 |
| B. Vite React SPA + Supabase | 가장 단순한 구조 | 제외: 브라우저에서 렌더링해서 검색 노출과 링크 미리보기가 약하다 |
| C. Next.js + Payload CMS | 관리자 화면이 이미 갖춰져 있다 | 제외: 관리자 화면을 꾸밀 여지가 적고, 스택을 직접 고를 일이 거의 없다 |

## 스택 (2026-12 기준 최신 안정 버전)
| 영역 | 선택 | 버전 |
|---|---|---|
| 프레임워크 | Next.js (App Router, Turbopack) + React | 16.x / 19.x |
| 언어 | TypeScript (strict) | create-next-app 기본값 |
| CSS | Tailwind CSS v4 + shadcn/ui, 다크 모드는 next-themes | 4.x |
| 글 본문 스타일 | @tailwindcss/typography (`prose`) | |
| 에디터 | Tiptap v3 (StarterKit, 이미지, 링크, 코드블록 하이라이트, placeholder) | 3.x |
| 서버 데이터 상태 | TanStack Query v5 (관리자 화면, 댓글 같은 클라이언트 쪽 데이터) | 5.x |
| 화면 상태 | Zustand v5 (에디터 UI, 모달 같은 전역 UI 상태) | 5.x |
| 폼과 검증 | react-hook-form + zod v4 | |
| DB, 인증, 파일 | Supabase (Postgres, Auth, Storage), `@supabase/ssr` | |
| 코드 품질 | ESLint + Prettier (prettier-plugin-tailwindcss) | |
| 패키지 매니저 | npm (이미 설치되어 있음) | 11.x |

상태관리 원칙:
- 글 목록과 글 상세는 서버 컴포넌트가 직접 가져온다. 이 부분에는 상태관리가 필요 없다.
- 쓰기 동작(글 저장, 댓글 작성)은 Server Actions로 처리한다.
- 브라우저에서 계속 바뀌는 데이터만 TanStack Query로, 순수 UI 상태만 Zustand로 관리한다.

## 데이터 모델 초안
- `profiles`: id(auth.users), display_name, avatar_url, role(`admin` | `user`)
- `posts`: id, slug(unique), title, content(Tiptap JSON), content_html, excerpt, cover_image, status(`draft` | `published`), published_at, created_at, updated_at
- `comments`: id, post_id, user_id, body, created_at
- Storage 버킷 `post-images`: 공개 읽기, 쓰기는 admin만
- RLS: 공개된 글은 누구나 읽을 수 있다. 글 작성과 수정은 admin만 할 수 있다. 댓글 작성은 로그인한 사용자만, 삭제는 작성자 본인과 admin만 할 수 있다.

**제안(확인 필요)**: 관리자는 본인 한 명(이메일 로그인)으로 한다. 댓글 작성자는 GitHub 또는 Google 소셜 로그인으로 받는다. 익명 댓글은 스팸 문제 때문에 제외한다.

## 폴더 구조
```
src/
  app/
    (blog)/            공개 영역: 홈(글 목록), posts/[slug]
    admin/             관리자: 글 목록, new, [id]/edit (로그인 보호)
    login/
  components/
    ui/                shadcn 컴포넌트
    editor/            Tiptap 에디터
  lib/
    supabase/          server.ts, client.ts, middleware.ts
    queries/           TanStack Query 훅
  stores/              Zustand 스토어
supabase/migrations/   SQL 스키마와 RLS
```

## 세팅이 끝나면 동작해야 하는 것
1. `npm run dev`로 실행되고, `npm run build`와 `npm run lint`가 통과한다.
2. Tailwind, shadcn 컴포넌트, 다크 모드 토글이 동작한다.
3. `/admin/posts/new`에서 Tiptap 에디터로 서식이 들어간 글을 쓸 수 있다. 저장은 Supabase를 연결한 뒤에 동작한다.
4. Supabase 클라이언트(서버용, 브라우저용)와 세션 갱신 미들웨어가 연결되어 있고, `/admin`은 로그인하지 않으면 접근할 수 없다.
5. 마이그레이션 SQL(테이블과 RLS)과 `.env.example`, README 설정 안내가 있다.

## 범위 밖 (다음 단계)
- 댓글 UI, 검색, 태그, RSS, SEO 메타 자동화, 배포(Vercel)
- Supabase 프로젝트 생성과 키 발급: 사용자가 직접 하고, 할 일을 README에 안내한다.

## 빌더 재량
- 세부 Tiptap 확장 구성, shadcn 컴포넌트 선택, 디자인 톤
- TypeScript 7이 Next 16과 호환되지 않으면 호환되는 5.x 최신 버전을 쓴다
