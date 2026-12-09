type Neighborly = { slug: string; tags: string[] };

export type Neighbors<T> = {
  tag: string | null;
  older: T | null;
  newer: T | null;
};

/**
 * Previous (older) and next (newer) posts around `current`, within its first tag,
 * or among all posts when it has no tags. `postsNewestFirst` must be sorted newest first.
 */
export function findNeighbors<T extends Neighborly>(
  postsNewestFirst: T[],
  current: Neighborly,
): Neighbors<T> {
  const tag = current.tags[0] ?? null;
  const pool = tag
    ? postsNewestFirst.filter((post) => post.tags.includes(tag))
    : postsNewestFirst;
  const index = pool.findIndex((post) => post.slug === current.slug);
  if (index === -1) return { tag, older: null, newer: null };
  return {
    tag,
    older: pool[index + 1] ?? null,
    newer: pool[index - 1] ?? null,
  };
}
