import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminHomePage() {
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-2xl font-bold">대시보드</h1>
      <p className="text-muted-foreground">
        글 목록 관리는 다음 단계에서 추가됩니다.
      </p>
      <div className="flex gap-2">
        <Button
          render={<Link href="/admin/posts/new" className="no-underline" />}
        >
          새 글 쓰기
        </Button>
        <Button
          variant="outline"
          render={<Link href="/admin/about" className="no-underline" />}
        >
          소개 수정
        </Button>
      </div>
    </div>
  );
}
