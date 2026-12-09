-- 테이블 권한(GRANT)을 명시한다.
-- 최근 Supabase 프로젝트는 public 스키마의 새 테이블에 anon/authenticated 권한을 자동으로 주지 않는다.
-- GRANT는 "이 역할이 테이블에 접근할 수 있는가", RLS는 "어떤 행에 접근할 수 있는가"를 정한다. 둘 다 필요하다.

grant usage on schema public to anon, authenticated;

-- 읽기: 어떤 행이 보이는지는 RLS가 결정한다.
grant select on public.posts, public.comments, public.profiles to anon, authenticated;

-- 글: 쓰기는 로그인 사용자에게만 열고, RLS가 관리자만 통과시킨다.
grant insert, update, delete on public.posts to authenticated;

-- 댓글: 로그인 사용자가 작성/삭제 (RLS가 본인·관리자로 제한)
grant insert, delete on public.comments to authenticated;

-- 프로필: 표시 이름과 아바타만 수정 가능 (role 자기 승격 방지, init 마이그레이션 참고)
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
