import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { GoogleSignInButton } from "./google-button";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인" };

function LoginOptions({
  next,
  error,
}: {
  next: string | null;
  error: string | null;
}) {
  return (
    <div className="grid gap-6">
      {error === "google" && (
        <p role="alert" className="text-destructive text-sm">
          구글 로그인에 실패했습니다. 다시 시도해 주세요.
        </p>
      )}
      <GoogleSignInButton next={next} />
      <div className="grid gap-4">
        <p className="text-ink-3 border-rule border-t pt-4 text-xs">
          관리자는 이메일로 로그인할 수도 있습니다.
        </p>
        <LoginForm next={next} />
      </div>
    </div>
  );
}

async function LoginOptionsFromParams({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return (
    <LoginOptions
      next={typeof next === "string" ? next : null}
      error={typeof error === "string" ? error : null}
    />
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  const configured = getSupabaseEnv() !== null;

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="border-rule-strong w-full max-w-sm border-t ring-0">
        <CardHeader>
          <CardTitle className="font-serif text-xl font-bold">로그인</CardTitle>
          <CardDescription>
            {configured
              ? "구글 계정으로 로그인합니다."
              : "Supabase가 아직 연결되지 않았습니다. README의 설정 안내를 따라 .env.local을 채워주세요."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<LoginOptions next={null} error={null} />}>
            <LoginOptionsFromParams searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
