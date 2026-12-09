import { describe, expect, it, vi } from "vitest";
import { addImageSizes, readImageSize } from "./image-size";

function png(w: number, h: number) {
  const b = new Uint8Array(33);
  b.set([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48,
    0x44, 0x52,
  ]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
}
function gif(w: number, h: number) {
  const b = new Uint8Array(10);
  b.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  new DataView(b.buffer).setUint16(6, w, true);
  new DataView(b.buffer).setUint16(8, h, true);
  return b;
}
function jpeg(w: number, h: number) {
  // SOI, an APP0 segment to skip, then SOF0 with height and width.
  const app0 = [0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46];
  const sof = [
    0xff,
    0xc0,
    0x00,
    0x0b,
    0x08,
    h >> 8,
    h & 255,
    w >> 8,
    w & 255,
    0x01,
    0,
    0,
    0,
  ];
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof]);
}
function webp(w: number, h: number) {
  // VP8X: canvas width-1 and height-1 as 24-bit little endian.
  const b = new Uint8Array(30);
  b.set([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50,
    0x38, 0x58,
  ]);
  const put24 = (at: number, v: number) =>
    b.set([v & 255, (v >> 8) & 255, (v >> 16) & 255], at);
  put24(24, w - 1);
  put24(27, h - 1);
  return b;
}

describe("readImageSize", () => {
  it("reads PNG, GIF, JPEG and WebP headers", () => {
    expect(readImageSize(png(1200, 630))).toEqual({ width: 1200, height: 630 });
    expect(readImageSize(gif(40, 20))).toEqual({ width: 40, height: 20 });
    expect(readImageSize(jpeg(800, 600))).toEqual({ width: 800, height: 600 });
    expect(readImageSize(webp(1920, 1080))).toEqual({
      width: 1920,
      height: 1080,
    });
  });

  it("returns null for anything else", () => {
    expect(readImageSize(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(readImageSize(new Uint8Array(3))).toBeNull();
  });
});

describe("addImageSizes", () => {
  const STORAGE = "https://proj.supabase.co";
  const own = `${STORAGE}/storage/v1/object/public/post-images/a/b.png`;
  const fetchImage = vi.fn(async (url: string) =>
    url === own
      ? new Response(png(1200, 630))
      : new Response("nope", { status: 404 }),
  );

  it("adds width and height to the site's own images in both the HTML and the editor JSON", async () => {
    const html = `<p>x</p><img src="${own}" alt="그림"><img src="https://elsewhere.test/c.png">`;
    const json = {
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "image", attrs: { src: own, alt: "그림" } },
        { type: "image", attrs: { src: "https://elsewhere.test/c.png" } },
      ],
    };
    const out = await addImageSizes(
      { html, json },
      { storageOrigin: STORAGE, fetchImage },
    );
    expect(out.html).toBe(
      `<p>x</p><img src="${own}" alt="그림" width="1200" height="630"><img src="https://elsewhere.test/c.png">`,
    );
    expect(out.json.content?.[1].attrs).toEqual({
      src: own,
      alt: "그림",
      width: 1200,
      height: 630,
    });
    expect(out.json.content?.[2].attrs).toEqual({
      src: "https://elsewhere.test/c.png",
    });
    // never fetches other hosts
    expect(fetchImage).toHaveBeenCalledTimes(1);
    expect(fetchImage).toHaveBeenCalledWith(own);
  });

  it("leaves images that already have a size, and survives a failed read", async () => {
    const sized = `<img src="${own}" width="10" height="5">`;
    const broken = `<img src="${STORAGE}/storage/v1/object/public/post-images/missing.png">`;
    fetchImage.mockClear();
    const out = await addImageSizes(
      { html: sized + broken, json: { type: "doc" } },
      { storageOrigin: STORAGE, fetchImage },
    );
    expect(out.html).toBe(sized + broken);
    expect(fetchImage).toHaveBeenCalledTimes(1);
  });
});
