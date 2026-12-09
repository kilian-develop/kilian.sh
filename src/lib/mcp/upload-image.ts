import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, extname, isAbsolute, join } from "node:path";
import type { BlogClient } from "@/lib/posts/save";

export const IMAGE_BUCKET = "post-images";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const DEFAULT_FOLDER = "uploads";
const MAX_NAME_TRIES = 50;

/** SVG is left out on purpose: the bucket is public and an SVG can carry script. */
const TYPES: Record<
  string,
  { type: string; label: string; magic: (b: Uint8Array) => boolean }
> = {
  png: {
    type: "image/png",
    label: "png",
    magic: (b) =>
      startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  jpg: {
    type: "image/jpeg",
    label: "jpg",
    magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  },
  gif: {
    type: "image/gif",
    label: "gif",
    magic: (b) => ascii(b, 0, 4) === "GIF8",
  },
  webp: {
    type: "image/webp",
    label: "webp",
    magic: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  },
};
TYPES.jpeg = TYPES.jpg;

function startsWith(b: Uint8Array, sig: number[]) {
  return sig.every((v, i) => b[i] === v);
}
function ascii(b: Uint8Array, from: number, to: number) {
  return String.fromCharCode(...b.subarray(from, to));
}

/** Lowercase a–z, 0–9, "-" and "_"; everything else becomes "-". */
function safeName(raw: string, fallback: string) {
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
 * Uploads a local image into the public post-images bucket, under the post's folder.
 * Never overwrites an existing object: a taken name gets -1, -2, …
 */
export async function uploadImage(
  supabase: BlogClient,
  { path, slug }: { path: string; slug?: string },
): Promise<UploadImageResult> {
  const fail = (error: string): UploadImageResult => ({ ok: false, error });

  const full =
    path === "~" || path.startsWith("~/")
      ? join(homedir(), path.slice(1))
      : path;
  if (!isAbsolute(full))
    return fail("절대 경로로 주세요 (예: /Users/me/a.png 또는 ~/a.png)");

  const ext = extname(full).slice(1).toLowerCase();
  const kind = TYPES[ext];

  let size: number;
  try {
    const info = await stat(full);
    if (!info.isFile()) return fail(`파일이 아닙니다: ${full}`);
    size = info.size;
  } catch {
    return fail(`파일을 찾을 수 없습니다: ${full}`);
  }
  if (!kind) return fail("png, jpg, gif, webp 이미지만 올릴 수 있습니다");
  if (size > MAX_IMAGE_BYTES)
    return fail("이미지는 10MB 이하만 올릴 수 있습니다");

  const body = new Uint8Array(await readFile(full));
  if (!kind.magic(body))
    return fail(`파일 내용이 ${kind.label} 이미지가 아닙니다`);

  const folder = safeName(slug ?? "", DEFAULT_FOLDER);
  const base = safeName(basename(full, extname(full)), "image");
  const bucket = supabase.storage.from(IMAGE_BUCKET);

  for (let i = 0; i < MAX_NAME_TRIES; i++) {
    const key = `${folder}/${i === 0 ? base : `${base}-${i}`}.${ext}`;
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
