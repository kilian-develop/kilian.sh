"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSiteIntro } from "./actions";

const MAX = 200;

/** The one-line site intro: home page, search description, share cards, RSS. */
export function SiteIntroForm({ initial }: { initial: string }) {
  const [intro, setIntro] = useState(initial);
  const [isPending, startTransition] = useTransition();

  function submit() {
    startTransition(async () => {
      const result = await saveSiteIntro(intro);
      if (result.ok) toast.success("소개 문구를 저장했습니다");
      else toast.error(result.error);
    });
  }

  return (
    <form
      className="grid gap-2 border-b pb-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Label htmlFor="site-intro">첫 화면 소개 문구</Label>
      <p className="text-ink-3 text-sm">
        첫 화면, 검색 결과 설명, 링크 공유 카드, RSS에 쓰입니다.
      </p>
      <div className="flex gap-2">
        <Input
          id="site-intro"
          value={intro}
          maxLength={MAX}
          onChange={(e) => setIntro(e.target.value)}
        />
        <Button type="submit" aria-label="소개 문구 저장" disabled={isPending}>
          저장
        </Button>
      </div>
      <p className="text-ink-3 text-right text-xs">
        {intro.length}/{MAX}
      </p>
    </form>
  );
}
