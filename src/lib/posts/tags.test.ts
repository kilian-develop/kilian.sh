import { describe, expect, it } from "vitest";
import { canonicalizeTags, countTags, parseTagInput, topicHref } from "./tags";

describe("parseTagInput", () => {
  it("splits on commas, trims, drops empties and case-insensitive duplicates", () => {
    expect(parseTagInput(" Spring, kafka ,, spring,Kafka ")).toEqual([
      "Spring",
      "kafka",
    ]);
  });

  it("returns an empty list for blank input", () => {
    expect(parseTagInput("  ,  ")).toEqual([]);
  });
});

describe("canonicalizeTags", () => {
  it("reuses the existing spelling of a tag that differs only in case", () => {
    expect(canonicalizeTags(["spring", "Redis"], ["Spring", "Kafka"])).toEqual([
      "Spring",
      "Redis",
    ]);
  });

  it("removes duplicates created by canonicalizing", () => {
    expect(canonicalizeTags(["spring", "SPRING"], ["Spring"])).toEqual([
      "Spring",
    ]);
  });
});

describe("countTags", () => {
  it("counts tags, most used first", () => {
    expect(countTags([{ tags: ["A", "B"] }, { tags: ["B"] }])).toEqual([
      { tag: "B", count: 2 },
      { tag: "A", count: 1 },
    ]);
  });

  it("orders ties by name", () => {
    expect(countTags([{ tags: ["Kafka", "Cache"] }]).map((t) => t.tag)).toEqual(
      ["Cache", "Kafka"],
    );
  });
});

describe("topicHref", () => {
  it("encodes characters that would break the path", () => {
    expect(topicHref("C#")).toBe("/topics/C%23");
    expect(topicHref("a/b")).toBe("/topics/a%2Fb");
    expect(topicHref("자바")).toBe(`/topics/${encodeURIComponent("자바")}`);
  });
});
