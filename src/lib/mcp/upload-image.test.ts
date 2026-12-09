import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { BlogClient } from "@/lib/posts/save";
import { fakeStorage } from "@/test/fake-storage";
import { MAX_IMAGE_BYTES, uploadImage } from "./upload-image";

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]);
const GIF = new TextEncoder().encode("GIF89a....");
const WEBP = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");

let dir: string;
let s: ReturnType<typeof fakeStorage>;
const client = () => ({ storage: s.storage }) as unknown as BlogClient;
async function file(name: string, body: Uint8Array) {
  const p = join(dir, name);
  await writeFile(p, body);
  return p;
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "upload-image-"));
  s = fakeStorage();
});

describe("uploadImage", () => {
  it("uploads into post-images/{slug}/ and returns the public URL", async () => {
    const r = await uploadImage(client(), {
      path: await file("Diagram.PNG", PNG),
      slug: "my-post",
    });
    expect(r).toEqual({
      ok: true,
      url: "https://storage.test/public/post-images/my-post/diagram.png",
    });
    const stored = s.files.get("post-images/my-post/diagram.png");
    expect(stored?.contentType).toBe("image/png");
    expect(Array.from(stored!.body)).toEqual(Array.from(PNG));
  });

  it("uses the uploads folder when no slug is given", async () => {
    const r = await uploadImage(client(), { path: await file("a.jpg", JPEG) });
    expect(r).toMatchObject({
      url: "https://storage.test/public/post-images/uploads/a.jpg",
    });
  });

  it("accepts jpeg, gif and webp with their content types", async () => {
    await uploadImage(client(), { path: await file("a.jpeg", JPEG) });
    await uploadImage(client(), { path: await file("b.gif", GIF) });
    await uploadImage(client(), { path: await file("c.webp", WEBP) });
    expect(s.files.get("post-images/uploads/a.jpeg")?.contentType).toBe(
      "image/jpeg",
    );
    expect(s.files.get("post-images/uploads/b.gif")?.contentType).toBe(
      "image/gif",
    );
    expect(s.files.get("post-images/uploads/c.webp")?.contentType).toBe(
      "image/webp",
    );
  });

  it("never overwrites: a taken name gets a number", async () => {
    const p = await file("a.png", PNG);
    await uploadImage(client(), { path: p, slug: "x" });
    const second = await uploadImage(client(), { path: p, slug: "x" });
    const third = await uploadImage(client(), { path: p, slug: "x" });
    expect(second).toMatchObject({
      url: expect.stringMatching(/\/post-images\/x\/a-1\.png$/),
    });
    expect(third).toMatchObject({
      url: expect.stringMatching(/\/post-images\/x\/a-2\.png$/),
    });
  });

  it("turns names into safe storage keys", async () => {
    const r = await uploadImage(client(), {
      path: await file("전체 구조 (v2).png", PNG),
      slug: "../../etc",
    });
    expect(r).toMatchObject({
      url: "https://storage.test/public/post-images/etc/v2.png",
    });
    const k = await uploadImage(client(), {
      path: await file("그림.png", PNG),
    });
    expect(k).toMatchObject({
      url: "https://storage.test/public/post-images/uploads/image.png",
    });
  });

  it("expands ~ to the home directory", async () => {
    const r = await uploadImage(client(), {
      path: "~/definitely-not-here-xyz.png",
    });
    expect(r).toEqual({
      ok: false,
      error: expect.stringContaining("파일을 찾을 수 없습니다"),
    });
    if (!r.ok) expect(r.error).not.toContain("~");
  });

  it("rejects missing files and directories", async () => {
    expect(
      await uploadImage(client(), { path: join(dir, "nope.png") }),
    ).toEqual({
      ok: false,
      error: `파일을 찾을 수 없습니다: ${join(dir, "nope.png")}`,
    });
    expect(await uploadImage(client(), { path: dir })).toMatchObject({
      ok: false,
    });
  });

  it("rejects relative paths", async () => {
    expect(await uploadImage(client(), { path: "img/a.png" })).toEqual({
      ok: false,
      error: "절대 경로로 주세요 (예: /Users/me/a.png 또는 ~/a.png)",
    });
  });

  it("rejects other file types, including svg", async () => {
    const r = await uploadImage(client(), {
      path: await file("a.svg", new TextEncoder().encode("<svg/>")),
    });
    expect(r).toEqual({
      ok: false,
      error: "png, jpg, gif, webp 이미지만 올릴 수 있습니다",
    });
    expect(s.files.size).toBe(0);
  });

  it("rejects a file whose contents do not match its extension", async () => {
    const r = await uploadImage(client(), {
      path: await file("fake.png", new TextEncoder().encode("hello")),
    });
    expect(r).toEqual({
      ok: false,
      error: "파일 내용이 png 이미지가 아닙니다",
    });
  });

  it("rejects files over the size limit", async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(PNG);
    const r = await uploadImage(client(), { path: await file("big.png", big) });
    expect(r).toEqual({
      ok: false,
      error: "이미지는 10MB 이하만 올릴 수 있습니다",
    });
  });

  it("passes on storage errors", async () => {
    s.failNext("boom");
    const r = await uploadImage(client(), { path: await file("a.png", PNG) });
    expect(r).toEqual({ ok: false, error: "이미지를 올리지 못했습니다: boom" });
  });
});
