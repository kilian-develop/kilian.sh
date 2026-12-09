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
});
