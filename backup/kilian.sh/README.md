# 이전 블로그(kilian.sh) 게시글 백업

이전 React Router v7 + MDX 블로그에서 게시글과 이미지만 보관한 폴더입니다. 새 블로그 코드에서는 사용하지 않습니다.

- 원본: https://github.com/kilian-develop/kilian.sh (교체 직전 커밋 `b7cdecdb3ffb511077b8a4f2f6d5a6120212e4b9`, 태그 `archive/react-router-blog`)
- `posts/`: MDX 게시글 25개 (frontmatter: title, date, tags, excerpt, thumbnail)
- `images/posts/`: 본문 이미지. 게시글은 `/images/posts/...` 경로로 참조합니다.
- 일부 글은 MDX 안에 JSX 컴포넌트(mermaid 다이어그램 등)를 씁니다. Supabase로 옮길 때 변환이 필요합니다.
- 게시글 라이선스: CC BY-NC-SA 4.0
