import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, extname, isAbsolute, join } from "node:path";
import {
  detectImageKind,
  MAX_IMAGE_BYTES,
  storeImage,
  type UploadImageResult,
} from "@/lib/posts/image-upload";
import type { BlogClient } from "@/lib/posts/save";

export { MAX_IMAGE_BYTES } from "@/lib/posts/image-upload";
export type { UploadImageResult } from "@/lib/posts/image-upload";

const EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp"]);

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

  let size: number;
  try {
    const info = await stat(full);
    if (!info.isFile()) return fail(`파일이 아닙니다: ${full}`);
    size = info.size;
  } catch {
    return fail(`파일을 찾을 수 없습니다: ${full}`);
  }
  if (!EXTENSIONS.has(ext))
    return fail("png, jpg, gif, webp 이미지만 올릴 수 있습니다");
  if (size > MAX_IMAGE_BYTES)
    return fail("이미지는 10MB 이하만 올릴 수 있습니다");

  const body = new Uint8Array(await readFile(full));
  const kind = detectImageKind(body);
  const expected = ext === "jpeg" ? "jpg" : ext;
  if (kind?.ext !== expected)
    return fail(`파일 내용이 ${expected} 이미지가 아닙니다`);

  return storeImage(supabase, { body, name: basename(full), slug, ext });
}
