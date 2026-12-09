-- 시리즈: 여러 편으로 이어지는 글을 묶습니다. 같은 series 이름끼리 한 시리즈입니다.
-- series_order가 있으면 그 순서, 없으면 발행 순서로 정렬합니다.
-- 이미 앞의 마이그레이션을 실행한 프로젝트는 이 파일만 SQL Editor에서 실행하면 됩니다.

alter table public.posts
  add column series text
    check (series is null or char_length(btrim(series)) between 1 and 60),
  add column series_order integer
    check (series_order is null or series_order between 1 and 999);

create index posts_series_idx on public.posts (series) where series is not null;
