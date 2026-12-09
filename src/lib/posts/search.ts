/** Escapes LIKE wildcards so the query matches literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Escapes a value for a double-quoted PostgREST filter value. */
function quotePostgrest(value: string): string {
  return `"${value.replace(/[\\"]/g, (c) => `\\${c}`)}"`;
}

/**
 * PostgREST `or()` filter matching the query in the title or excerpt, case-insensitively.
 * Quoting keeps commas and parentheses in the query from breaking the filter syntax.
 */
export function buildSearchFilter(q: string): string {
  const pattern = quotePostgrest(`%${escapeLike(q.trim())}%`);
  return `title.ilike.${pattern},excerpt.ilike.${pattern}`;
}
