import { describe, expect, it } from "vitest";
import { formatDate, formatDotDate, yearOf } from "./format-date";

describe("formatDate", () => {
  it("formats an ISO timestamp as a Korean date in Seoul time", () => {
    expect(formatDate("2026-12-08T16:30:00Z")).toBe("2026년 12월 9일");
  });
});

describe("formatDotDate", () => {
  it("formats as YYYY.MM.DD in Seoul time", () => {
    expect(formatDotDate("2025-12-02T16:00:00Z")).toBe("2025.12.03");
  });
});

describe("yearOf", () => {
  it("uses the Seoul calendar year", () => {
    expect(yearOf("2025-12-31T16:00:00Z")).toBe(2026);
  });
});
