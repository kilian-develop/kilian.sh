import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots", () => {
  it("allows the site, hides admin/login/search and points to the sitemap", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(["/admin", "/login", "/preview", "/search"]);
    expect(result.sitemap).toBe("https://kilian.sh/sitemap.xml");
  });
});
