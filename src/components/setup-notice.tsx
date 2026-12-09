export function SetupNotice() {
  return (
    <p className="text-ink-3 border-rule border-l-2 py-1 pl-4 font-sans text-sm leading-relaxed">
      Supabase가 아직 연결되지 않았습니다. README의 &ldquo;Supabase 연결&rdquo;
      안내를 따라
      <code className="mx-1 font-mono">.env.local</code>을 채우고 개발 서버를
      다시 시작하세요.
    </p>
  );
}
