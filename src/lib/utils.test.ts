import { describe, expect, it } from "vitest";

describe("test environment", () => {
  it("runs in jsdom with jest-dom matchers", () => {
    const el = document.createElement("div");
    el.textContent = "hello";
    document.body.append(el);
    expect(el).toBeInTheDocument();
  });
});
