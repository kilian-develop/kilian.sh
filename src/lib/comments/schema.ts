import { z } from "zod";

import { COMMENT_MAX_LENGTH } from "./limits";

export { COMMENT_MAX_LENGTH };

export const commentBodySchema = z
  .string()
  .trim()
  .min(1, "댓글 내용을 입력해 주세요")
  .max(COMMENT_MAX_LENGTH, `댓글은 ${COMMENT_MAX_LENGTH}자까지 쓸 수 있습니다`);
