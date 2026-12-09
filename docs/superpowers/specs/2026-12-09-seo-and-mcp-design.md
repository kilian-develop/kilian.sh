# SEO + MCP 글쓰기 설계

두 개의 독립된 기능. 순서: **1. SEO → 2. MCP**. 브랜치 `feat/seo-mcp`(리디자인 브랜치 `feat/redesign-12` 위에서 시작 — 그 PR이 먼저 머지되는 것을 전제).

## 공통 제약

- Next.js 16.5 (`cacheComponents`, `partialPrefetching`). 코드 전 `node_modules/next/dist/docs/` 확인 (특히 `app/api-reference/file-conventions/metadata/`).
- Supabase secret/service_role 키 사용 금지. 비밀값을 코드·채팅·커밋에 넣지 않는다.
- 사이트 상수는 `src/lib/site.ts`(`SITE_URL`, `SITE_NAME`, `SITE_INTRO`, `ABOUT_SLUG`) 재사용.
- about 글은 기존 규칙대로 목록·sitemap 등에서 제외.
- 기존 테스트/lint/typecheck/build/test:db 통과 유지.

---

## 1. SEO

### 의도
검색엔진에 글이 잘 잡히고, 링크 공유 시(카카오톡·슬랙·X) 제목·요약·이미지가 보이게 한다.

### 접근
Next 16 내장 메타데이터 API(`sitemap.ts`, `robots.ts`, `generateMetadata`, `opengraph-image.tsx` + `next/og`). 외부 SEO 라이브러리는 쓰지 않음(내장으로 충분).

### 동작
- **`/sitemap.xml`**: `/`, `/archive`, `/about`(about 글이 있을 때), 발행 글 전체(`lastModified` = `updated_at`), 글이 있는 주제 페이지(`/topics/[tag]`). 절대 URL(`SITE_URL`), 경로는 URL 인코딩. Supabase 미설정/오류 시 정적 페이지만.
- **`/robots.txt`**: 전체 허용, `Disallow: /admin`, `/login`, `/search`. `Sitemap: {SITE_URL}/sitemap.xml`.
- **canonical**: 모든 공개 페이지에 `alternates.canonical`(상대 경로 — `metadataBase`가 이미 `SITE_URL`). 검색 페이지는 `robots: { index: false }`.
- **Open Graph / Twitter**: 루트 기본값(`siteName`, `locale: ko_KR`, `type: website`, `twitter.card: summary_large_image`). 글 페이지는 `type: article`, `publishedTime`, `modifiedTime`, `tags`, 제목·요약(excerpt).
- **OG 이미지**: `src/app/(blog)/posts/[slug]/opengraph-image.tsx` — 1200×630, 흰 배경, 상단 `kilian.sh`, 큰 세리프 제목(최대 3줄, 넘치면 말줄임), 하단 날짜·태그. 사이트 기본 이미지(`src/app/opengraph-image.tsx`: 사이트 이름 + 소개 문구)도 같은 톤. 한글 글꼴은 Google Fonts CSS API에서 **이미지에 쓰인 글자만**(`text=` 파라미터) Noto Serif KR TTF를 받아 사용. 글꼴을 못 받으면 기본 글꼴로라도 이미지를 생성(실패로 페이지가 깨지지 않게).
- **구조화 데이터**: 글 페이지에 JSON-LD `BlogPosting`(headline, datePublished, dateModified, author `{ "@type": "Person", name: SITE_NAME }`, keywords=tags, url, image=OG 이미지). `<` 는 `<`로 이스케이프해 `<script>` 탈출 방지.
- **Search Console**: `GOOGLE_SITE_VERIFICATION` 환경변수가 있으면 `metadata.verification.google`에 넣음(선택).

### 비목표
sitemap 분할, 다국어, 이미지 sitemap, 네이버 웹마스터 전용 태그(요청 시 추가).

---

## 2. MCP 글쓰기

### 의도
Claude Code에서 정리한 내용을 바로 블로그 글로 올린다(사용자 결정: Claude Code에서 실행). 기본은 초안, 명시적으로 요청할 때만 발행(사용자 결정: B안).

### 접근 (승인됨)
| 항목 | 채택 | 제외한 대안 |
|---|---|---|
| 실행 | 저장소 안 로컬 **stdio MCP 서버** (`mcp/` 디렉터리, Claude Code가 실행) | 블로그 서버에 원격 MCP 엔드포인트 — 인증·배포 부담 |
| 인증 | 관리자 이메일/비밀번호로 Supabase 로그인(`signInWithPassword`) → 관리자 세션으로 쓰기, 기존 RLS 그대로 | service_role 키(금지), 별도 API 토큰 테이블(과함) |
| 캐시 갱신 | 블로그에 `POST /api/revalidate` 추가. `Authorization: Bearer <관리자 access token>`을 받아 그 토큰으로 `is_admin()` 확인 후 `revalidateTag(POSTS_TAG)`(또는 Route Handler에서 허용되는 동등 API — 문서 확인). 새 공유 비밀값 없음 | 공유 secret env — 관리할 비밀 하나 증가 |

### 도구
| 도구 | 입력 | 동작 |
|---|---|---|
| `list_tags` | — | 사용 중인 태그와 글 수 |
| `list_posts` | `status?: "draft" \| "published" \| "all"`(기본 all) | slug, 제목, 상태, 발행일, 태그 (about 제외) |
| `create_post` | `title`, `markdown`, `tags?`, `slug?`, `publish?: boolean`(기본 false) | 초안 생성. `publish: true`면 발행까지. slug 생략 시 제목에서 생성(`slugify`), 충돌하면 오류로 알려줌 |
| `get_post` | `slug` | 제목, 상태, 태그, 발행일, **본문을 마크다운으로**(아래 역변환) 반환. 수정 전에 읽기용 *(사용자 결정: A)* |
| `update_post` | `slug`, 바꿀 필드(`title?`, `markdown?`, `tags?`) | **초안만** 수정. 공개된 글이면 오류("update_published_post를 쓰세요") *(사용자 결정: A)* |
| `update_published_post` | `update_post`와 같음 | 공개된 글 수정(즉시 사이트 반영). 초안이면 오류 |
| `publish_post` | `slug` | 초안 발행(`published_at`이 없을 때만 지금 시각으로) |
| `get_about` | — | 소개 페이지 제목과 본문(마크다운). 없으면 "아직 없음" *(사용자 요청으로 추가)* |
| `update_about` | `title?`, `markdown` | 소개 페이지 작성/수정. 소개는 항상 공개라 **즉시 사이트 반영** — 매번 확인 대상 |

- 공개 사이트를 바꾸는 도구는 `create_post(publish: true)`, `publish_post`, `update_published_post`, `update_about` 넷. README에서 이 넷은 Claude Code 권한 허용목록에 넣지 말라고 안내(매번 확인 받도록). 나머지는 허용목록에 넣어도 됨.
- `markdown`을 주면 본문 전체를 교체한다. 도구 설명에 "먼저 get_post로 읽고 고친 전체 본문을 보낼 것"을 명시.
- 소개 저장은 웹의 `saveAbout`과 같은 규칙(slug `about`, 항상 published, 태그 없음)을 공유 함수로 분리해 함께 쓴다.
- 저장 규칙은 웹 관리자와 동일하게 **공유 코드**로: `postInputSchema` 검증, `canonicalizeTags`, `toExcerpt`, about 예약 slug, `published_at` 규칙. `savePost`의 DB 로직을 Next 의존성(`next/cache`, 쿠키 클라이언트) 없는 순수 함수(예: `src/lib/posts/save.ts`, Supabase 클라이언트를 인자로 받음)로 분리해 서버 액션과 MCP가 함께 쓴다.
- 결과로 글 URL(`SITE_URL/posts/slug`)과 상태를 돌려준다.

### 마크다운 → 에디터 형식
- 마크다운 → HTML(CommonMark + GFM 표/취소선 정도) → Tiptap JSON(`@tiptap/html`의 서버용 `generateJSON`, 에디터와 **같은 확장 목록**을 공유 모듈로) → 저장 시 `content`(JSON)와 `content_html`(그 JSON에서 다시 생성한 HTML)을 함께 저장. 그래야 관리자 에디터에서 그대로 열린다.
- 여백 주석: 인라인 `^[주석 텍스트]` → footnote 노드(텍스트만). 표준 각주 `[^1]` + 정의도 지원하면 좋음(빌더 재량, 최소 인라인 형식은 필수).
- 코드 파일명: ` ```java title="A.java" ` → codeBlock `filename`.
- 이미지: 마크다운 이미지 URL만(파일 업로드 없음). 에디터가 지원하지 않는 요소(표 등)는 문단 텍스트로 보존하거나 제외 — 조용히 사라지지 않게 도구 결과에 경고로 알린다.
- 본문 HTML은 기존 `postInputSchema`의 본문 비어있음 검사를 통과해야 한다.

### 에디터 형식 → 마크다운 (get_post용 역변환)
- 저장된 Tiptap JSON(`content`)을 마크다운으로: 문단, 제목(h2/h3), 굵게·기울임·취소선·인라인 코드, 링크, 목록(중첩 포함), 인용, 구분선, 줄바꿈, 이미지(URL), 코드블록(언어 + `title="파일명"`), 여백 주석(`^[텍스트]`).
- **왕복 보장**: 에디터가 만들 수 있는 문서 → 마크다운 → 다시 변환했을 때 같은 Tiptap JSON이 나와야 한다(단위 테스트로 고정). 이미지·주석·파일명이 수정 왕복에서 사라지지 않는 것이 핵심.
- 표현 못 하는 노드가 있으면 결과에 경고를 넣는다(조용히 잃지 않게).

### 설정 (사용자)
- `.mcp.json`(저장소, 비밀 없음)에 서버 실행 명령 등록, 비밀은 환경변수 `BLOG_ADMIN_EMAIL`, `BLOG_ADMIN_PASSWORD`(+ 기존 `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY`, `BLOG_SITE_URL` 선택)로 — 사용자가 셸/로컬 설정에 직접 넣는다. README에 방법 안내.
- 로그인 실패, 관리자 아님, Supabase 미설정은 도구 오류 메시지로 명확히.
- 캐시 갱신 호출이 실패해도 글 저장은 성공으로 두고 "사이트 반영이 늦을 수 있음" 경고를 결과에 포함.

### 비목표
이미지 파일 업로드, 글 삭제 도구, 원격(웹) MCP, 초안 되돌리기(공개 글을 초안으로).

## 빌더에게 맡기는 것
- 마크다운 파서 선택(가볍고 유지되는 것), MCP SDK 사용 방식, 파일 구성.
- OG 이미지 레이아웃 세부.
- 테스트 구성 — 단 다음은 단위 테스트로 고정: sitemap 항목(about 제외·인코딩), robots 규칙, JSON-LD 이스케이프, 마크다운 변환(각주·파일명·코드·지원 안 되는 요소 경고), 저장 공유 함수(태그 정규화·published_at 규칙), revalidate 라우트(토큰 없음/관리자 아님 → 401/403, 관리자 → 갱신), 마크다운 왕복(이미지·주석·파일명 포함), update_post/update_published_post 상태 검사.
