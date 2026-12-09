import type { Post } from "@/types/database";

type Row = Post;
type Filter = (row: Row) => boolean;
type Result = {
  data: unknown;
  error: { code: string; message: string } | null;
};

/**
 * In-memory stand-in for `supabase.from("posts")`, covering the query-builder calls
 * this app makes: select / insert / update / delete with eq, neq, is, in, order, single, maybeSingle.
 * Unique slug is enforced (error 23505), like the real table.
 */
export function fakePostsDb(initial: Partial<Row>[] = []) {
  let seq = 0;
  const rows: Row[] = initial.map((r) => makeRow(r));

  function makeRow(r: Partial<Row>): Row {
    seq += 1;
    return {
      id: r.id ?? `id-${seq}`,
      slug: r.slug ?? `slug-${seq}`,
      title: r.title ?? "",
      content: r.content ?? { type: "doc", content: [] },
      content_html: r.content_html ?? "",
      excerpt: r.excerpt ?? null,
      cover_image: r.cover_image ?? null,
      status: r.status ?? "draft",
      published_at: r.published_at ?? null,
      tags: r.tags ?? [],
      series: r.series ?? null,
      series_order: r.series_order ?? null,
      created_at: r.created_at ?? "2025-01-01T00:00:00Z",
      updated_at: r.updated_at ?? "2025-01-01T00:00:00Z",
    } as Row;
  }

  function pick(row: Row, columns: string): unknown {
    if (columns.trim() === "*") return { ...row };
    const out: Record<string, unknown> = {};
    for (const c of columns.split(",").map((s) => s.trim())) {
      out[c] = row[c as keyof Row];
    }
    return out;
  }

  function query(
    kind: "select" | "insert" | "update" | "delete",
    payload?: Partial<Row>,
  ) {
    const filters: Filter[] = [];
    let columns: string | null = kind === "select" ? "*" : null;
    let mode: "many" | "single" | "maybe" = "many";
    let order: { col: keyof Row; asc: boolean } | null = null;

    const run = (): Result => {
      if (kind === "insert") {
        if (rows.some((r) => r.slug === payload!.slug)) {
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        const row = makeRow(payload!);
        rows.push(row);
        return shape([row]);
      }
      const matched = rows.filter((r) => filters.every((f) => f(r)));
      if (kind === "delete") {
        for (const r of matched) rows.splice(rows.indexOf(r), 1);
      }
      if (kind === "update") {
        if (
          payload!.slug &&
          rows.some((r) => r.slug === payload!.slug && !matched.includes(r))
        ) {
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        for (const r of matched)
          Object.assign(r, payload, { updated_at: "2025-06-01T00:00:00Z" });
      }
      if (order) {
        const { col, asc } = order;
        matched.sort((a, b) =>
          String(a[col] ?? "") < String(b[col] ?? "")
            ? asc
              ? -1
              : 1
            : asc
              ? 1
              : -1,
        );
      }
      return shape(matched);
    };

    const shape = (list: Row[]): Result => {
      const data = columns === null ? null : list.map((r) => pick(r, columns!));
      if (mode === "many") return { data, error: null };
      if (list.length === 0) {
        return mode === "maybe"
          ? { data: null, error: null }
          : { data: null, error: { code: "PGRST116", message: "no rows" } };
      }
      return { data: data ? (data as unknown[])[0] : null, error: null };
    };

    const builder = {
      select(cols = "*") {
        columns = cols;
        return builder;
      },
      eq(col: keyof Row, v: unknown) {
        filters.push((r) => r[col] === v);
        return builder;
      },
      neq(col: keyof Row, v: unknown) {
        filters.push((r) => r[col] !== v);
        return builder;
      },
      is(col: keyof Row, v: null) {
        filters.push((r) => r[col] === v);
        return builder;
      },
      in(col: keyof Row, vs: unknown[]) {
        filters.push((r) => vs.includes(r[col]));
        return builder;
      },
      order(col: keyof Row, opts?: { ascending?: boolean }) {
        order = { col, asc: opts?.ascending ?? true };
        return builder;
      },
      single() {
        mode = "single";
        return Promise.resolve(run());
      },
      maybeSingle() {
        mode = "maybe";
        return Promise.resolve(run());
      },
      then<T>(resolve: (r: Result) => T, reject?: (e: unknown) => T) {
        return Promise.resolve(run()).then(resolve, reject);
      },
    };
    return builder;
  }

  const client = {
    from(table: string) {
      if (table !== "posts") throw new Error(`unexpected table ${table}`);
      return {
        select: (cols?: string) => query("select").select(cols),
        insert: (row: Partial<Row>) => query("insert", row),
        update: (row: Partial<Row>) => query("update", row),
        delete: () => query("delete"),
      };
    },
  };

  return { client, rows };
}
