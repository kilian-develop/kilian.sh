-- 댓글 수정: 작성자 본인만, 본문만, 삭제되지 않은 댓글만 고칠 수 있습니다(관리자도 남의 글은 못 고침).
-- 고친 시각(edited_at)은 DB가 기록해서 "(수정됨)"으로 보여 줍니다.
-- 이미 앞의 마이그레이션을 실행한 프로젝트는 이 파일만 SQL Editor에서 실행하면 됩니다.

alter table public.comments add column edited_at timestamptz;

grant update (body) on public.comments to authenticated;

create policy "authors edit their comments"
  on public.comments for update to authenticated
  using ((select auth.uid()) = user_id and deleted_at is null)
  with check ((select auth.uid()) = user_id and deleted_at is null);

create or replace function public.mark_comment_edited()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- delete_comment가 본문을 비우는 경우(삭제 표시)는 수정이 아닙니다.
  if new.body is distinct from old.body and new.deleted_at is null then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

create trigger comments_mark_edited
  before update of body on public.comments
  for each row execute function public.mark_comment_edited();
