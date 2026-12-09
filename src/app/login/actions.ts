"use server";

import { redirect } from "next/navigation";
import { safeRedirectPath } from "@/lib/auth/guard";
import { loginSchema, type LoginInput } from "@/lib/auth/schema";
import { createClient } from "@/lib/supabase/server";

export async function signIn(
  input: LoginInput,
  next: string | null,
): Promise<{ error: string }> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: "이메일과 비밀번호를 확인하세요" };

  const supabase = await createClient();
  if (!supabase) return { error: "Supabase 설정이 필요합니다" };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error)
    return { error: "로그인에 실패했습니다. 이메일과 비밀번호를 확인하세요" };

  redirect(safeRedirectPath(next));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  redirect("/");
}
