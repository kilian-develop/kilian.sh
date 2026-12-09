import { describe, expect, it } from "vitest";
import { postInputSchema } from "./schema";

const valid = {
  title: "첫 글",
  slug: "첫-글",
  content: { type: "doc", content: [] },
  contentHtml: "<p>본문</p>",
  status: "draft" as const,
};

describe("postInputSchema", () => {
  it("accepts a valid post", () => {
    expect(postInputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an empty title", () => {
    expect(postInputSchema.safeParse({ ...valid, title: "   " }).success).toBe(
      false,
    );
  });

  it("rejects an empty editor body", () => {
    expect(
      postInputSchema.safeParse({ ...valid, contentHtml: "<p></p>" }).success,
    ).toBe(false);
  });

  it("rejects a slug with spaces or uppercase", () => {
    expect(
      postInputSchema.safeParse({ ...valid, slug: "Hello World" }).success,
    ).toBe(false);
  });

  it("rejects an unknown status", () => {
    expect(
      postInputSchema.safeParse({ ...valid, status: "archived" }).success,
    ).toBe(false);
  });

  it("defaults tags to an empty list", () => {
    const parsed = postInputSchema.parse(valid);
    expect(parsed.tags).toEqual([]);
  });

  it("rejects more than 10 tags", () => {
    const tags = Array.from({ length: 11 }, (_, i) => `t${i}`);
    const result = postInputSchema.safeParse({ ...valid, tags });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "태그는 10개까지 붙일 수 있습니다",
    );
  });

  it("rejects a tag longer than 30 characters", () => {
    const result = postInputSchema.safeParse({
      ...valid,
      tags: ["a".repeat(31)],
    });
    expect(result.error?.issues[0]?.message).toBe(
      "태그는 30자 이하여야 합니다",
    );
  });

  it("reserves the about slug for the About page", () => {
    const result = postInputSchema.safeParse({ ...valid, slug: "about" });
    expect(result.error?.issues[0]?.message).toBe(
      "about은 소개 페이지용 주소입니다",
    );
  });
});
