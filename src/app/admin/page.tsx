import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminHomePage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-bold">대시보드</h1>
      <p className="text-muted-foreground">
        글 목록 관리는 다음 단계에서 추가됩니다.
      </p>
      <div>
        <Button render={<Link href="/admin/posts/new" />}>새 글 쓰기</Button>
      </div>
    </div>
  );
}
