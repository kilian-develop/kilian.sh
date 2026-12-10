import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Static imports of these client files land in the first load of every public page. */
const read = (path: string) => readFileSync(`src/${path}`, "utf8");
const staticImports = (src: string) =>
  [...src.matchAll(/^import[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]);

describe("public page bundle", () => {
  it("loads the Supabase browser client only when it is needed", () => {
    for (const file of [
      "components/account/use-viewer.ts",
      "components/account/account-menu.tsx",
    ])
      expect(staticImports(read(file))).not.toContain("@/lib/supabase/client");
  });

  it("keeps zod out of the comment form", () => {
    expect(
      staticImports(read("components/comments/comment-list.tsx")),
    ).not.toContain("@/lib/comments/schema");
  });

  it("loads the account dropdown only for signed-in readers", () => {
    expect(
      staticImports(read("components/account/account-menu.tsx")),
    ).not.toContain("@/components/ui/dropdown-menu");
  });

  it("does not wrap the site in an unused query client", () => {
    expect(read("components/providers.tsx")).not.toContain("@tanstack");
  });
});
