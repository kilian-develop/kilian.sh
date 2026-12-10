import { beforeEach, describe, expect, it } from "vitest";
import type { BlogClient } from "@/lib/posts/save";
import { fakeStorage } from "@/test/fake-storage";
import { detectImageKind, storeImage } from "./image-upload";

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1,
]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]);
const SVG = new TextEncoder().encode(
  "<svg xmlns='http://www.w3.org/2000/svg'/>",
);

let s: ReturnType<typeof fakeStorage>;
const client = () => ({ storage: s.storage }) as unknown as BlogClient;
beforeEach(() => {
  s = fakeStorage();
});

describe("detectImageKind", () => {
  it("tells the type from the file's contents, never from its name", () => {
    expect(detectImageKind(PNG)?.ext).toBe("png");
    expect(detectImageKind(JPEG)?.ext).toBe("jpg");
    expect(detectImageKind(SVG)).toBeNull();
  });
});

describe("storeImage", () => {
  it("stores a pasted or picked file under the post's folder with a safe name", async () => {
    const r = await storeImage(client(), {
      body: PNG,
      name: "스크린샷 2026.PNG",
      slug: "my-post",
    });
    expect(r).toEqual({
      ok: true,
      url: "https://storage.test/public/post-images/my-post/2026.png",
    });
    expect(s.files.get("post-images/my-post/2026.png")?.contentType).toBe(
      "image/png",
    );
  });

  it("uses the contents' type for the extension and 'image' for a name with nothing usable", async () => {
    const r = await storeImage(client(), { body: JPEG, name: "사진.png" });
    expect(r).toEqual({
      ok: true,
      url: "https://storage.test/public/post-images/uploads/image.jpg",
    });
  });

  it("never overwrites: a taken name gets a number", async () => {
    await storeImage(client(), { body: PNG, name: "a.png", slug: "p" });
    const r = await storeImage(client(), {
      body: PNG,
      name: "a.png",
      slug: "p",
    });
    expect(r.ok && r.url).toMatch(/\/p\/a-1\.png$/);
  });

  it("rejects non-images (svg included) and files over 10MB", async () => {
    expect(await storeImage(client(), { body: SVG, name: "a.svg" })).toEqual({
      ok: false,
      error: "png, jpg, gif, webp 이미지만 올릴 수 있습니다",
    });
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big.set(PNG);
    expect(await storeImage(client(), { body: big, name: "big.png" })).toEqual({
      ok: false,
      error: "이미지는 10MB 이하만 올릴 수 있습니다",
    });
  });
});
