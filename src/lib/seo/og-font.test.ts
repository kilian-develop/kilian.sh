import { afterEach, describe, expect, it, vi } from "vitest";
import { loadOgFont } from "./og-font";

const css =
  "@font-face { src: url(https://fonts.gstatic.com/s/x/f.ttf) format('truetype'); }";

afterEach(() => vi.unstubAllGlobals());

describe("loadOgFont", () => {
  it("fetches only the characters used, then the font file", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.startsWith("https://fonts.googleapis.com")
        ? new Response(css)
        : new Response(new Uint8Array([1, 2, 3])),
    );
    vi.stubGlobal("fetch", fetchMock);
    const font = await loadOgFont("가나 A");
    expect(font?.byteLength).toBe(3);
    expect(fetchMock.mock.calls[0][0]).toContain(
      `text=${encodeURIComponent("가나 A")}`,
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://fonts.gstatic.com/s/x/f.ttf",
    );
  });

  it("returns null when the CSS request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    expect(await loadOgFont("가")).toBeNull();
  });

  it("returns null when the network throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    expect(await loadOgFont("가")).toBeNull();
  });

  it("returns null when the CSS has no font url", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("/* nothing */")),
    );
    expect(await loadOgFont("가")).toBeNull();
  });
});
