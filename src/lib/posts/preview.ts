import "server-only";
import { checkAdminAccess } from "@/lib/auth/admin";
import { ABOUT_SLUG } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

export type PreviewResult =
  | { status: "ok"; post: Post }
  | { status: "login" }
  | { status: "forbidden" }
  | { status: "missing" };

export type DraftSummary = Pick<Post, "slug" | "title" | "updated_at">;

/**
 * Any post (draft or published) for the admin's preview, read uncached with the admin's session.
 * RLS already hides drafts from others; the role check makes the answer explicit.
 */
export async function getPostForPreview(slug: string): Promise<PreviewResult> {
  const supabase = await createClient();
  if (!supabase || slug === ABOUT_SLUG) return { status: "missing" };
  const access = await checkAdminAccess(supabase);
  if (access !== "ok") return { status: access };
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`글을 불러오지 못했습니다: ${error.message}`);
  return data ? { status: "ok", post: data } : { status: "missing" };
}

/** Drafts for the admin dashboard, last edited first (call behind the admin gate). */
export async function getDraftSummaries(): Promise<DraftSummary[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("posts")
    .select("slug, title, updated_at")
    .eq("status", "draft")
    .neq("slug", ABOUT_SLUG)
    .order("updated_at", { ascending: false });
  if (error)
    throw new Error(`초안 목록을 불러오지 못했습니다: ${error.message}`);
  return data ?? [];
}
