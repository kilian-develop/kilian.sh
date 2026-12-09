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
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인" };

async function LoginFormWithNext({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : null} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  const configured = getSupabaseEnv() !== null;

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>관리자 로그인</CardTitle>
          <CardDescription>
            {configured
              ? "글을 쓰고 관리하려면 로그인하세요."
              : "Supabase가 아직 연결되지 않았습니다. README의 설정 안내를 따라 .env.local을 채워주세요."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<LoginForm next={null} />}>
            <LoginFormWithNext searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
