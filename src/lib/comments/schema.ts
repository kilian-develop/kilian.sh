import { z } from "zod";

/** Matches the comments_body_check constraint in the database. */
export const COMMENT_MAX_LENGTH = 2000;

export const commentBodySchema = z
  .string()
  .trim()
  .min(1, "댓글 내용을 입력해 주세요")
  .max(COMMENT_MAX_LENGTH, `댓글은 ${COMMENT_MAX_LENGTH}자까지 쓸 수 있습니다`);
