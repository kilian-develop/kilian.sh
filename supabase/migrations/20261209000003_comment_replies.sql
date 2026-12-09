-- 댓글 답글(한 단계)과 "삭제된 댓글입니다" 표시
-- 이미 앞의 마이그레이션을 실행한 프로젝트는 이 파일만 SQL Editor에서 실행하면 됩니다.

alter table public.comments
  add column parent_id uuid references public.comments (id) on delete cascade,
  add column deleted_at timestamptz;

create index comments_parent_id_idx on public.comments (parent_id);

-- 삭제 표시된 댓글은 본문을 비운다. 그 외에는 공백이 아닌 1~2000자.
alter table public.comments drop constraint comments_body_check;
alter table public.comments add constraint comments_body_check check (
  char_length(body) <= 2000
  and (deleted_at is not null or char_length(btrim(body)) >= 1)
);

-- 답글은 같은 글의, 지워지지 않은 최상위 댓글에만 달 수 있다(답글의 답글 없음).
create or replace function public.check_comment_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent public.comments%rowtype;
begin
  if new.parent_id is null then
    return new;
  end if;
  select * into parent from public.comments where id = new.parent_id;
  if not found or parent.post_id <> new.post_id then
    raise exception '답글을 달 댓글을 찾지 못했습니다' using errcode = '23514';
  end if;
  if parent.parent_id is not null then
    raise exception '답글에는 답글을 달 수 없습니다' using errcode = '23514';
  end if;
  if parent.deleted_at is not null then
    raise exception '삭제된 댓글에는 답글을 달 수 없습니다' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger comments_check_parent
  before insert or update of parent_id, post_id on public.comments
  for each row execute function public.check_comment_parent();

-- 삭제는 이 함수로만: 본인 또는 관리자. 답글이 남아 있으면 본문만 비우고 표시를 남기고,
-- 없으면 지운다. 마지막 답글이 지워져 빈 껍데기만 남은 부모 댓글도 함께 지운다.
create or replace function public.delete_comment(comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.comments%rowtype;
begin
  select * into target from public.comments where id = comment_id;
  if not found then
    return;
  end if;
  if (select auth.uid()) is distinct from target.user_id and not public.is_admin() then
    raise exception '이 댓글을 지울 권한이 없습니다' using errcode = '42501';
  end if;

  if exists (select 1 from public.comments where parent_id = target.id) then
    update public.comments set body = '', deleted_at = now() where id = target.id;
  else
    delete from public.comments where id = target.id;
    if target.parent_id is not null then
      delete from public.comments p
      where p.id = target.parent_id
        and p.deleted_at is not null
        and not exists (select 1 from public.comments c where c.parent_id = p.id);
    end if;
  end if;
end;
$$;

revoke execute on function public.delete_comment(uuid) from public, anon;
grant execute on function public.delete_comment(uuid) to authenticated;

-- 직접 삭제는 막고(답글까지 함께 지워지므로) 함수만 쓰게 한다.
-- 쓰기는 글·부모·본문만: 작성자(user_id 기본값 auth.uid())와 삭제 표시는 사용자가 정할 수 없다.
revoke insert, update, delete on public.comments from anon, authenticated;
grant insert (post_id, parent_id, body) on public.comments to authenticated;
