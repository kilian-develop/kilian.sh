import { describe, expect, it } from "vitest";
import { findNeighbors } from "./neighbors";

const n3 = { slug: "n3", tags: ["Spring"] };
const n2 = { slug: "n2", tags: ["Kafka"] };
const n1 = { slug: "n1", tags: ["Spring", "Kafka"] };
const newestFirst = [n3, n2, n1];

describe("findNeighbors", () => {
  it("moves within the post's first tag", () => {
    expect(findNeighbors(newestFirst, n1)).toEqual({
      tag: "Spring",
      older: null,
      newer: n3,
    });
    expect(findNeighbors(newestFirst, n3)).toEqual({
      tag: "Spring",
      older: n1,
      newer: null,
    });
  });

  it("uses all posts when the post has no tags", () => {
    const plain = { slug: "p", tags: [] as string[] };
    const list = [n3, plain, n1];
    expect(findNeighbors(list, plain)).toEqual({
      tag: null,
      older: n1,
      newer: n3,
    });
  });

  it("returns no neighbours when the post is not in the list", () => {
    expect(findNeighbors(newestFirst, { slug: "x", tags: ["Spring"] })).toEqual(
      { tag: "Spring", older: null, newer: null },
    );
  });
});
