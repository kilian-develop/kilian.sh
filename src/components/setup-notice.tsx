export function SetupNotice() {
  return (
    <div className="text-muted-foreground rounded-md border border-dashed p-6 text-sm">
      Supabase가 아직 연결되지 않았습니다. README의 &ldquo;Supabase 연결&rdquo;
      안내를 따라
      <code className="mx-1">.env.local</code>을 채우고 개발 서버를 다시
      시작하세요.
    </div>
  );
}
