import type { BlogClient } from "@/lib/posts/save";

/** Shared by the admin editor (browser) and the MCP upload tool (local files). */

export const IMAGE_BUCKET = "post-images";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const DEFAULT_FOLDER = "uploads";
const MAX_NAME_TRIES = 50;

export type ImageKind = {
  ext: string;
  type: string;
  magic: (b: Uint8Array) => boolean;
};

const startsWith = (b: Uint8Array, sig: number[]) =>
  sig.every((v, i) => b[i] === v);
const ascii = (b: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...b.subarray(from, to));

/** SVG is left out on purpose: the bucket is public and an SVG can carry script. */
export const IMAGE_KINDS: ImageKind[] = [
  {
    ext: "png",
    type: "image/png",
    magic: (b) =>
      startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    ext: "jpg",
    type: "image/jpeg",
    magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  },
  { ext: "gif", type: "image/gif", magic: (b) => ascii(b, 0, 4) === "GIF8" },
  {
    ext: "webp",
    type: "image/webp",
    magic: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  },
];

/** The image type from the file's first bytes; null for anything else. */
export function detectImageKind(body: Uint8Array): ImageKind | null {
  return IMAGE_KINDS.find((kind) => kind.magic(body)) ?? null;
}

/** Lowercase a–z, 0–9, "-" and "_"; everything else becomes "-". */
export function safeName(raw: string, fallback: string) {
  const name = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  return name || fallback;
}

export type UploadImageResult =
  { ok: true; url: string } | { ok: false; error: string };

/**
 * Stores an image in the public post-images bucket under post-images/{slug}/ and returns
 * its public URL. The type comes from the contents; a taken name gets -1, -2, …
 */
export async function storeImage(
  supabase: BlogClient,
  {
    body,
    name,
    slug,
    ext,
  }: {
    body: Uint8Array;
    name: string;
    slug?: string;
    /** Keeps the caller's spelling (jpeg); defaults to the type's usual one. */
    ext?: string;
  },
): Promise<UploadImageResult> {
  const fail = (error: string): UploadImageResult => ({ ok: false, error });
  const kind = detectImageKind(body);
  if (!kind) return fail("png, jpg, gif, webp 이미지만 올릴 수 있습니다");
  if (body.byteLength > MAX_IMAGE_BYTES)
    return fail("이미지는 10MB 이하만 올릴 수 있습니다");

  const folder = safeName(slug ?? "", DEFAULT_FOLDER);
  const base = safeName(name.replace(/\.[^.]*$/, ""), "image");
  const bucket = supabase.storage.from(IMAGE_BUCKET);

  for (let i = 0; i < MAX_NAME_TRIES; i++) {
    const key = `${folder}/${i === 0 ? base : `${base}-${i}`}.${ext ?? kind.ext}`;
    const { error } = await bucket.upload(key, body, {
      contentType: kind.type,
      upsert: false,
    });
    if (!error)
      return { ok: true, url: bucket.getPublicUrl(key).data.publicUrl };
    if (!isAlreadyExists(error))
      return fail(`이미지를 올리지 못했습니다: ${error.message}`);
  }
  return fail("같은 이름의 이미지가 너무 많습니다. 파일 이름을 바꿔 주세요");
}

function isAlreadyExists(error: { message: string }) {
  const code = (error as { statusCode?: string }).statusCode;
  return code === "409" || /already exists/i.test(error.message);
}
