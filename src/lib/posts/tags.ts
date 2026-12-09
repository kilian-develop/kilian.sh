/** Removes duplicates ignoring case, keeping the first spelling. */
function dedupeIgnoringCase(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "Spring, kafka" → ["Spring", "kafka"]: trimmed, no empties, no case-insensitive duplicates. */
export function parseTagInput(raw: string): string[] {
  return dedupeIgnoringCase(
    raw
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
  );
}

/**
 * Rewrites tags that match an existing tag ignoring case to the existing spelling,
 * so one topic is stored under one spelling and lookups can match exactly.
 */
export function canonicalizeTags(tags: string[], existing: string[]): string[] {
  const known = new Map(existing.map((tag) => [tag.toLowerCase(), tag]));
  return dedupeIgnoringCase(
    tags.map((tag) => known.get(tag.toLowerCase()) ?? tag),
  );
}

export type TagCount = { tag: string; count: number };

/** Tag usage counts, most used first, ties by name. */
export function countTags(posts: { tags: string[] }[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const post of posts)
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "ko"));
}

export function topicHref(tag: string): string {
  return `/topics/${encodeURIComponent(tag)}`;
}
