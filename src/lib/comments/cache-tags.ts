/** Cache tag for one post's comments; expired by the comment actions. */
export function commentsTag(postId: string): string {
  return `comments:${postId}`;
}
