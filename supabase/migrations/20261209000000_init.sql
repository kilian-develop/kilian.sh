-- 초기 스키마: profiles, posts, comments, post-images 버킷과 RLS

-- ─── profiles ────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

-- 관리자 여부. RLS 정책 안에서 profiles를 다시 읽을 때 재귀를 피하려고 security definer로 만든다.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- 가입 시 profiles 행 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── posts ───────────────────────────────────────────────────
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 200),
  content jsonb not null default '{}'::jsonb,   -- Tiptap JSON (편집용 원본)
  content_html text not null default '',          -- 렌더링용 HTML
  excerpt text,
  cover_image text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_published_idx on public.posts (published_at desc) where status = 'published';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- ─── comments ────────────────────────────────────────────────
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index comments_post_id_idx on public.comments (post_id, created_at);

-- ─── RLS ─────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;

-- profiles: 누구나 읽기(댓글 작성자 표시용), 본인만 수정. role 변경은 SQL 편집기(관리자)에서만.
create policy "profiles are readable by everyone"
  on public.profiles for select using (true);

create policy "users update own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 컬럼 단위 revoke는 테이블 단위 UPDATE 권한이 있으면 효과가 없다.
-- 테이블 UPDATE 권한을 회수하고 수정 가능한 컬럼만 다시 허용해서 role 자기 승격을 막는다.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- posts: 발행된 글은 누구나, 관리자는 전부 읽기. 쓰기는 관리자만.
create policy "published posts are readable by everyone"
  on public.posts for select
  using (status = 'published' or (select public.is_admin()));

create policy "admins insert posts"
  on public.posts for insert with check ((select public.is_admin()));

create policy "admins update posts"
  on public.posts for update
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admins delete posts"
  on public.posts for delete using ((select public.is_admin()));

-- comments: 발행된 글의 댓글은 누구나 읽기, 로그인 사용자만 작성, 작성자 본인 또는 관리자만 삭제.
create policy "comments on published posts are readable"
  on public.comments for select
  using (exists (
    select 1 from public.posts p
    where p.id = post_id and (p.status = 'published' or (select public.is_admin()))
  ));

create policy "authenticated users comment on published posts"
  on public.comments for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
  );

create policy "authors or admins delete comments"
  on public.comments for delete
  using ((select auth.uid()) = user_id or (select public.is_admin()));

-- ─── Storage: post-images ────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "post images are publicly readable"
  on storage.objects for select using (bucket_id = 'post-images');

create policy "admins upload post images"
  on storage.objects for insert with check (bucket_id = 'post-images' and (select public.is_admin()));

create policy "admins update post images"
  on storage.objects for update using (bucket_id = 'post-images' and (select public.is_admin()));

create policy "admins delete post images"
  on storage.objects for delete using (bucket_id = 'post-images' and (select public.is_admin()));
