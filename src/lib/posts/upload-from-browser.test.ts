import { describe, expect, it, vi } from "vitest";
import { fakeStorage } from "@/test/fake-storage";

const s = fakeStorage();
let client: unknown = { storage: s.storage };
vi.mock("@/lib/supabase/client", () => ({ createClient: () => client }));
const { uploadFromBrowser } = await import("./upload-from-browser");

const png = new File(
  [Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  "Diagram.png",
  {
    type: "image/png",
  },
);

describe("uploadFromBrowser", () => {
  it("stores the file under the post's folder with the signed-in session", async () => {
    expect(await uploadFromBrowser(png, "my-post")).toEqual({
      ok: true,
      url: "https://storage.test/public/post-images/my-post/diagram.png",
    });
  });

  it("fails clearly when Supabase is not configured", async () => {
    client = null;
    expect(await uploadFromBrowser(png, "x")).toEqual({
      ok: false,
      error: "Supabase 설정이 필요합니다",
    });
  });
});
