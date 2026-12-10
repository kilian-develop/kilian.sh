import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { POSTS_TAG } from "@/lib/posts/cache-tags";
import type { BlogClient } from "@/lib/posts/save";
import { createPublicClient } from "@/lib/supabase/public";

/** Shown until the site_settings row exists (or when Supabase is not set up). */
export const DEFAULT_SITE_INTRO =
  "도메인에서 출발해 시스템을 고민하는 백엔드 개발자의 기록입니다.";

export const SITE_INTRO_MAX = 200;

export type SaveSiteIntroResult = { ok: true } | { ok: false; error: string };

/**
 * The site intro line (home page, meta description, OG cards, RSS), editable by the
 * admin. Cached with the posts, so saving it expires both.
 */
export async function getSiteIntro(): Promise<string> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");

  const supabase = createPublicClient();
  if (!supabase) return DEFAULT_SITE_INTRO;
  const { data, error } = await supabase
    .from("site_settings")
    .select("intro")
    .eq("id", 1)
    .maybeSingle();
  // A missing table (migration not run yet) must not take the site down.
  if (error || !data) return DEFAULT_SITE_INTRO;
  return data.intro;
}

export async function saveSiteIntroRow(
  supabase: BlogClient,
  input: string,
): Promise<SaveSiteIntroResult> {
  const intro = input.trim();
  if (!intro) return { ok: false, error: "소개 문구를 입력하세요" };
  if (intro.length > SITE_INTRO_MAX)
    return {
      ok: false,
      error: `소개 문구는 ${SITE_INTRO_MAX}자 이하여야 합니다`,
    };

  const { data, error } = await supabase
    .from("site_settings")
    .update({ intro })
    .eq("id", 1)
    .select("id");
  // RLS turns a non-admin update into zero rows rather than an error.
  if (error || !data?.length)
    return { ok: false, error: "소개 문구를 저장하지 못했습니다" };
  return { ok: true };
}
