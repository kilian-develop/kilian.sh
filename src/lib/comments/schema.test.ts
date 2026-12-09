import { describe, expect, it } from "vitest";
import { COMMENT_MAX_LENGTH, commentBodySchema } from "./schema";

describe("commentBodySchema", () => {
  it("trims and accepts 1 to 2000 characters, keeping inner line breaks", () => {
    expect(commentBodySchema.parse("  안녕\n하세요  ")).toBe("안녕\n하세요");
    expect(
      commentBodySchema.safeParse("가".repeat(COMMENT_MAX_LENGTH)).success,
    ).toBe(true);
    expect(COMMENT_MAX_LENGTH).toBe(2000);
  });

  it("rejects blank and too-long bodies with a message", () => {
    const blank = commentBodySchema.safeParse(" \n ");
    expect(blank.success).toBe(false);
    expect(blank.error?.issues[0].message).toBe("댓글 내용을 입력해 주세요");
    const long = commentBodySchema.safeParse("가".repeat(2001));
    expect(long.error?.issues[0].message).toBe(
      "댓글은 2000자까지 쓸 수 있습니다",
    );
  });
});
