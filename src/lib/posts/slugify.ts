/** URL-safe slug that keeps Hangul. Falls back to a time-based slug when nothing is left. */
export function slugify(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `post-${Date.now().toString(36)}`;
}
