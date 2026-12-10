import { storeImage, type UploadImageResult } from "@/lib/posts/image-upload";
import { createClient } from "@/lib/supabase/client";

/**
 * Uploads an image picked, pasted or dropped in the admin editor, straight from the
 * browser with the signed-in session (the bucket only lets admins write).
 */
export async function uploadFromBrowser(
  file: File,
  slug: string,
): Promise<UploadImageResult> {
  const supabase = createClient();
  if (!supabase) return { ok: false, error: "Supabase 설정이 필요합니다" };
  return storeImage(supabase, {
    body: new Uint8Array(await file.arrayBuffer()),
    name: file.name,
    slug,
  });
}
