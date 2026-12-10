import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "../login/actions";
import { AdminGate } from "./admin-gate";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
          <Link href="/admin" className="font-serif font-bold no-underline">
            관리자
          </Link>
          <nav className="flex gap-3 text-sm">
            <Link href="/admin/posts/new">새 글</Link>
            <Link href="/admin/about">소개 수정</Link>
            <Link href="/">블로그 보기</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <form action={signOut}>
              <Button variant="outline" size="sm" type="submit">
                로그아웃
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4">
        <Suspense fallback={<ListSkeleton />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </main>
    </div>
  );
}
