import { describe, expect, it } from "vitest";
import { slugify } from "./slugify";

describe("slugify", () => {
  it("lowercases and hyphenates English titles", () => {
    expect(slugify("Hello World!")).toBe("hello-world");
  });

  it("keeps Hangul and trims surrounding spaces", () => {
    expect(slugify("  안녕 하세요  ")).toBe("안녕-하세요");
  });

  it("collapses repeated separators", () => {
    expect(slugify("React -- 19 &  Next.js")).toBe("react-19-nextjs");
  });

  it("never returns an empty slug for symbol-only titles", () => {
    const slug = slugify("!!!");
    expect(slug).toMatch(/^post-[a-z0-9]+$/);
  });
});
