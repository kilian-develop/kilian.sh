-- 사이트 설정: 첫 화면 소개 문구처럼 사이트 전체에 한 번만 있는 값을 둡니다.
-- 행은 항상 하나(id = 1)이며, 누구나 읽고 관리자만 고칠 수 있습니다.
-- 이미 앞의 마이그레이션을 실행한 프로젝트는 이 파일만 SQL Editor에서 실행하면 됩니다.

create table public.site_settings (
  id smallint primary key default 1 check (id = 1),
  intro text not null check (char_length(btrim(intro)) between 1 and 200),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, intro)
values (1, '도메인에서 출발해 시스템을 고민하는 백엔드 개발자의 기록입니다.');

alter table public.site_settings enable row level security;

create policy "site settings are readable by everyone"
  on public.site_settings for select using (true);

create policy "admins update site settings"
  on public.site_settings for update
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.site_settings to anon, authenticated;
grant update (intro, updated_at) on public.site_settings to authenticated;
