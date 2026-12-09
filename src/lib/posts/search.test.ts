import { describe, expect, it } from "vitest";
import { buildSearchFilter } from "./search";

describe("buildSearchFilter", () => {
  it("searches title and excerpt with a quoted ilike pattern", () => {
    expect(buildSearchFilter("redis")).toBe(
      'title.ilike."%redis%",excerpt.ilike."%redis%"',
    );
  });

  it("keeps commas and parentheses inside the quoted value", () => {
    expect(buildSearchFilter("a,b (c)")).toBe(
      'title.ilike."%a,b (c)%",excerpt.ilike."%a,b (c)%"',
    );
  });

  it("escapes LIKE wildcards and PostgREST quoting characters", () => {
    // LIKE escapes: 50\%\_   then PostgREST quoting doubles every backslash and escapes "
    expect(buildSearchFilter('50%_"x\\')).toBe(
      'title.ilike."%50\\\\%\\\\_\\"x\\\\\\\\%",excerpt.ilike."%50\\\\%\\\\_\\"x\\\\\\\\%"',
    );
  });

  it("trims surrounding spaces", () => {
    expect(buildSearchFilter("  kafka ")).toBe(
      'title.ilike."%kafka%",excerpt.ilike."%kafka%"',
    );
  });
});
