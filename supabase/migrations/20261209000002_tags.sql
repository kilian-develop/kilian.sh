-- 글 태그(주제). 글당 최대 10개.
-- posts에는 grants 마이그레이션에서 테이블 단위 select/update 권한을 이미 줬으므로 새 GRANT는 필요 없다.
-- 어떤 글을 누가 고칠 수 있는지는 기존 RLS(관리자만 쓰기)가 그대로 적용된다.

alter table public.posts
  add column tags text[] not null default '{}'
  constraint posts_tags_max check (cardinality(tags) <= 10);

create index posts_tags_idx on public.posts using gin (tags);
