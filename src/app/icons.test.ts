import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const app = join(process.cwd(), "src/app");
const PNG = "89504e470d0a1a0a";
const pngSize = (buf: Buffer) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];

describe("site icons", () => {
  it("favicon.ico holds 16, 32 and 48 px PNG images", () => {
    const ico = readFileSync(join(app, "favicon.ico"));
    expect(ico.readUInt16LE(2)).toBe(1); // icon type
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => {
      const entry = 6 + i * 16;
      const offset = ico.readUInt32LE(entry + 12);
      const image = ico.subarray(offset, offset + ico.readUInt32LE(entry + 8));
      expect(image.subarray(0, 8).toString("hex")).toBe(PNG);
      return pngSize(image)[0];
    });
    expect(sizes).toEqual([16, 32, 48]);
  });

  it("has a 512 px icon and a 180 px Apple touch icon", () => {
    expect(pngSize(readFileSync(join(app, "icon.png")))).toEqual([512, 512]);
    expect(pngSize(readFileSync(join(app, "apple-icon.png")))).toEqual([
      180, 180,
    ]);
  });
});
