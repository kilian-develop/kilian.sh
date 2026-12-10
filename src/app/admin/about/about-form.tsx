"use client";

import type { JSONContent } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { useLeaveGuard } from "@/components/admin/use-leave-guard";
import { RichEditor } from "@/components/editor/rich-editor";
import { ABOUT_SLUG } from "@/lib/site";
import { uploadFromBrowser } from "@/lib/posts/upload-from-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveAbout } from "./actions";
import type { AboutDraft } from "./queries";

export function AboutForm({ initial }: { initial: AboutDraft | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(initial?.title ?? "소개");
  const startContent = (initial?.content ?? undefined) as
    JSONContent | undefined;
  const body = useRef<{ json: JSONContent; html: string }>({
    json: startContent ?? { type: "doc" },
    html: "",
  });

  const savedTitle = useRef(title);
  const savedHtml = useRef<string | null>(null);
  useLeaveGuard(
    () =>
      title !== savedTitle.current ||
      (savedHtml.current !== null && body.current.html !== savedHtml.current),
  );

  function submit() {
    startTransition(async () => {
      const result = await saveAbout({
        title,
        content: body.current.json,
        contentHtml: body.current.html,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      savedTitle.current = title;
      savedHtml.current = body.current.html;
      toast.success("소개를 저장했습니다");
      router.push("/about");
    });
  }

  return (
    <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
      <div className="grid gap-2">
        <Label htmlFor="title">제목</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <RichEditor
        value={startContent}
        onChange={(json, html) => {
          body.current = { json, html };
          savedHtml.current ??= html;
        }}
        uploadImage={(file) => uploadFromBrowser(file, ABOUT_SLUG)}
        placeholder="자기소개를 적어 보세요..."
      />
      <div className="flex justify-end">
        <Button type="button" disabled={isPending} onClick={submit}>
          저장
        </Button>
      </div>
    </form>
  );
}
