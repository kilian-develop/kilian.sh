-- 댓글 남용 방지: 한 사람이 1분에 5개, 24시간에 30개까지만 쓸 수 있습니다. 관리자는 제한 없음.
-- 메시지는 errcode 23514로 보내서 댓글 화면에 그대로 보입니다.
-- 이미 앞의 마이그레이션을 실행한 프로젝트는 이 파일만 SQL Editor에서 실행하면 됩니다.

create index if not exists comments_user_created_idx
  on public.comments (user_id, created_at desc);

create or replace function public.limit_comment_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  recent int;
  today int;
begin
  if (select public.is_admin()) then
    return new;
  end if;
  -- 같은 사람의 동시 요청은 차례로 세어서 한도를 넘지 않게 합니다.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select
    count(*) filter (where created_at > now() - interval '1 minute'),
    count(*)
  into recent, today
  from public.comments
  where user_id = new.user_id
    and created_at > now() - interval '24 hours';

  if recent >= 5 then
    raise exception '댓글을 너무 자주 쓰고 있습니다. 1분쯤 뒤에 다시 써 주세요'
      using errcode = '23514';
  end if;
  if today >= 30 then
    raise exception '오늘 쓸 수 있는 댓글 수(30개)를 넘었습니다. 내일 다시 써 주세요'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger comments_limit_rate
  before insert on public.comments
  for each row execute function public.limit_comment_rate();
