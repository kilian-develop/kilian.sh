import type { JSONContent } from "@tiptap/core";

export type ImageSize = { width: number; height: number };

/** Width and height from the first bytes of a PNG, GIF, JPEG or WebP file; null otherwise. */
export function readImageSize(b: Uint8Array): ImageSize | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const at = (i: number, ...bytes: number[]) =>
    bytes.every((x, k) => b[i + k] === x);

  if (b.length >= 24 && at(0, 0x89, 0x50, 0x4e, 0x47)) {
    return { width: v.getUint32(16), height: v.getUint32(20) };
  }
  if (b.length >= 10 && at(0, 0x47, 0x49, 0x46, 0x38)) {
    return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
  }
  if (b.length >= 4 && at(0, 0xff, 0xd8)) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      // SOF0-SOF15 carry the frame size, except DHT (C4), JPG (C8) and DAC (CC).
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      ) {
        return { height: v.getUint16(i + 5), width: v.getUint16(i + 7) };
      }
      i += 2 + v.getUint16(i + 2);
    }
    return null;
  }
  if (
    b.length >= 30 &&
    at(0, 0x52, 0x49, 0x46, 0x46) &&
    at(8, 0x57, 0x45, 0x42, 0x50)
  ) {
    const u24 = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
    if (at(12, 0x56, 0x50, 0x38, 0x58)) {
      return { width: u24(24) + 1, height: u24(27) + 1 };
    }
    if (at(12, 0x56, 0x50, 0x38, 0x20)) {
      return {
        width: v.getUint16(26, true) & 0x3fff,
        height: v.getUint16(28, true) & 0x3fff,
      };
    }
    if (at(12, 0x56, 0x50, 0x38, 0x4c)) {
      const bits = v.getUint32(21, true);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
  }
  return null;
}

const IMG = /<img\b((?:[^>"]|"[^"]*")*?)(\s*\/?)>/g;
const HEADER_BYTES = 128 * 1024;

type Options = {
  /** Only images under this origin (the project's Supabase storage) are read. */
  storageOrigin: string;
  fetchImage?: (url: string) => Promise<Response>;
};

/**
 * Gives the site's own images (Supabase storage) their width and height, in the saved HTML
 * and the editor JSON, so the page reserves their space before they load. Other hosts are
 * never fetched; an image that cannot be read is left as it is.
 */
export async function addImageSizes<T extends JSONContent>(
  doc: { html: string; json: T },
  {
    storageOrigin,
    fetchImage = (url) =>
      fetch(url, { headers: { Range: `bytes=0-${HEADER_BYTES - 1}` } }),
  }: Options,
): Promise<{ html: string; json: T }> {
  const own = (src: string) => src.startsWith(`${storageOrigin}/`);
  const wanted = new Set<string>();
  for (const [, attrs] of doc.html.matchAll(IMG)) {
    const src = attrs.match(/\bsrc="([^"]*)"/)?.[1];
    if (src && own(src) && !/\bwidth="/.test(attrs)) wanted.add(src);
  }
  if (wanted.size === 0) return doc;

  const sizes = new Map<string, ImageSize>();
  await Promise.all(
    [...wanted].map(async (src) => {
      try {
        const res = await fetchImage(src.replaceAll("&amp;", "&"));
        if (!res.ok) return;
        const size = readImageSize(new Uint8Array(await res.arrayBuffer()));
        if (size && size.width > 0 && size.height > 0) sizes.set(src, size);
      } catch {
        // Leave the image unsized: a missing size only costs a layout shift.
      }
    }),
  );
  if (sizes.size === 0) return doc;

  const html = doc.html.replace(IMG, (tag, attrs: string, end: string) => {
    const src = attrs.match(/\bsrc="([^"]*)"/)?.[1];
    const size = src && !/\bwidth="/.test(attrs) ? sizes.get(src) : undefined;
    return size
      ? `<img${attrs} width="${size.width}" height="${size.height}"${end}>`
      : tag;
  });

  const decoded = new Map(
    [...sizes].map(([src, size]) => [src.replaceAll("&amp;", "&"), size]),
  );
  const walk = (node: JSONContent): JSONContent => {
    const size =
      node.type === "image" &&
      typeof node.attrs?.src === "string" &&
      !node.attrs.width
        ? decoded.get(node.attrs.src)
        : undefined;
    return {
      ...node,
      ...(size && { attrs: { ...node.attrs, ...size } }),
      ...(node.content && { content: node.content.map(walk) }),
    };
  };
  return { html, json: walk(doc.json) as T };
}
