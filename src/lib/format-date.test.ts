import { describe, expect, it } from "vitest";
import { formatDate } from "./format-date";

describe("formatDate", () => {
  it("formats an ISO timestamp as a Korean date in Seoul time", () => {
    expect(formatDate("2026-12-08T16:30:00Z")).toBe("2026년 12월 9일");
  });
});
