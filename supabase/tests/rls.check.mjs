// RLS 검증: PGlite에 Supabase의 auth/storage 스키마를 흉내 내고 마이그레이션을 적용한 뒤 권한 규칙을 확인한다.
// 실행: npm run test:db  (Docker 불필요)
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const db = new PGlite();
const migrationsDir = new URL("../migrations/", import.meta.url);
const migrations = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(new URL(f, migrationsDir), "utf8"));
const ADMIN = "00000000-0000-0000-0000-000000000001";
const USER = "00000000-0000-0000-0000-000000000002";

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on all functions in schema auth to anon, authenticated;
  -- New Supabase projects no longer auto-grant table privileges to anon/authenticated,
  -- so migrations must grant explicitly. Do not add default privileges here.
`);
for (const sql of migrations) await db.exec(sql);
await db.exec(`
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  grant usage on all sequences in schema storage to anon, authenticated;
  insert into auth.users (id, email) values ('${ADMIN}', 'admin@x.com'), ('${USER}', 'user@x.com');
  update public.profiles set role = 'admin' where id = '${ADMIN}';
`);

const results = [];
async function as(role, sub, sql) {
  await db.exec(
    `reset role; select set_config('request.jwt.sub', '${sub ?? ""}', false); set role ${role};`,
  );
  try {
    const r = await db.query(sql);
    return { ok: true, rows: r.rows, affected: r.affectedRows };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally {
    await db.exec("reset role;");
  }
}
function check(name, cond, detail) {
  results.push(
    `${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + JSON.stringify(detail)}`,
  );
}

let r = await db.query(
  "select display_name, role from public.profiles order by role",
);
check("trigger created profiles for new users", r.rows.length === 2, r.rows);

r = await as(
  "authenticated",
  ADMIN,
  "insert into public.posts (slug, title, status) values ('pub','Pub','published'), ('draft','Draft','draft')",
);
check("admin can insert posts", r.ok, r);
r = await as(
  "authenticated",
  USER,
  "insert into public.posts (slug, title) values ('x','X')",
);
check("non-admin cannot insert posts", !r.ok, r);
r = await as("anon", null, "select slug from public.posts");
check(
  "anon sees only published posts",
  r.ok && r.rows.length === 1 && r.rows[0].slug === "pub",
  r,
);
r = await as("authenticated", ADMIN, "select slug from public.posts");
check("admin sees drafts too", r.ok && r.rows.length === 2, r);
r = await as("authenticated", USER, "update public.posts set title='hacked'");
check("non-admin update affects 0 rows", r.ok && r.affected === 0, r);

r = await as(
  "authenticated",
  ADMIN,
  "update public.posts set tags = array['Spring','Kafka'] where slug='pub'",
);
check("admin can set tags", r.ok && r.affected === 1, r);
r = await as("anon", null, "select tags from public.posts where slug='pub'");
check(
  "anon reads tags of published posts",
  r.ok && JSON.stringify(r.rows[0]?.tags) === '["Spring","Kafka"]',
  r,
);
r = await as(
  "authenticated",
  ADMIN,
  "update public.posts set tags = array['1','2','3','4','5','6','7','8','9','10','11'] where slug='pub'",
);
check("more than 10 tags rejected", !r.ok, r);
r = await as(
  "authenticated",
  USER,
  "update public.posts set tags = array['x']",
);
check("non-admin cannot change tags", r.ok && r.affected === 0, r);

const pub = (await db.query("select id from public.posts where slug='pub'"))
  .rows[0].id;
const draft = (await db.query("select id from public.posts where slug='draft'"))
  .rows[0].id;
r = await as(
  "authenticated",
  USER,
  `insert into public.comments (post_id, body) values ('${pub}', 'hi')`,
);
check("logged-in user can comment on published post", r.ok, r);
r = await as(
  "authenticated",
  USER,
  `insert into public.comments (post_id, body) values ('${draft}', 'hi')`,
);
check("user cannot comment on draft", !r.ok, r);
r = await as(
  "anon",
  null,
  `insert into public.comments (post_id, user_id, body) values ('${pub}', '${USER}', 'spoof')`,
);
check("anon cannot comment", !r.ok, r);
r = await as(
  "authenticated",
  ADMIN,
  `insert into public.comments (post_id, user_id, body) values ('${pub}', '${USER}', 'spoof')`,
);
check("cannot comment as someone else", !r.ok, r);
r = await as("anon", null, "select body from public.comments");
check("anon reads comments on published posts", r.ok && r.rows.length === 1, r);
r = await as("authenticated", ADMIN, "delete from public.comments");
check("admin can delete any comment", r.ok && r.affected === 1, r);

r = await as(
  "authenticated",
  USER,
  `update public.profiles set role='admin' where id='${USER}'`,
);
check("user cannot promote self to admin", !r.ok, r);
r = await as(
  "authenticated",
  USER,
  `update public.profiles set display_name='new' where id='${USER}'`,
);
check("user can update own display_name", r.ok && r.affected === 1, r);

r = await as(
  "authenticated",
  USER,
  "insert into storage.objects (bucket_id, name) values ('post-images','a.png')",
);
check("non-admin cannot upload images", !r.ok, r);
r = await as(
  "authenticated",
  ADMIN,
  "insert into storage.objects (bucket_id, name) values ('post-images','a.png')",
);
check("admin can upload images", r.ok, r);

r = await as("anon", null, "select intro from public.site_settings");
check(
  "anon reads the site intro",
  r.ok && r.rows.length === 1 && r.rows[0].intro.length > 0,
  r,
);
r = await as(
  "authenticated",
  USER,
  "update public.site_settings set intro='hacked'",
);
check("non-admin cannot change the site intro", r.ok && r.affected === 0, r);
r = await as(
  "authenticated",
  ADMIN,
  "update public.site_settings set intro='새 소개' where id = 1",
);
check("admin can change the site intro", r.ok && r.affected === 1, r);
r = await as(
  "authenticated",
  ADMIN,
  "insert into public.site_settings (id, intro) values (2, 'x')",
);
check("only one settings row can exist", !r.ok, r);
r = await as(
  "authenticated",
  ADMIN,
  "update public.site_settings set intro='  ' where id = 1",
);
check("blank intro rejected", !r.ok, r);

const before = (
  await db.query("select updated_at from public.posts where id=$1", [pub])
).rows[0].updated_at;
await new Promise((res) => setTimeout(res, 20));
await db.query("update public.posts set title='Pub2' where id=$1", [pub]);
const after = (
  await db.query("select updated_at from public.posts where id=$1", [pub])
).rows[0].updated_at;
check("updated_at trigger bumps timestamp", after > before, { before, after });

console.log(results.join("\n"));
process.exit(results.some((l) => l.startsWith("FAIL")) ? 1 : 0);
