"use client";

import type { JSONContent } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PostStatus } from "@/types/database";
import { slugify } from "@/lib/posts/slugify";
import { savePost } from "../actions";

export function PostForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const slugEdited = useRef(false);
  // Set after the first successful save, so later saves update the same post instead of inserting.
  const postId = useRef<string | undefined>(undefined);
  const body = useRef<{ json: JSONContent; html: string }>({
    json: { type: "doc" },
    html: "",
  });

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugEdited.current) setSlug(value.trim() ? slugify(value) : "");
  }

  function submit(status: PostStatus) {
    startTransition(async () => {
      const result = await savePost(
        {
          title,
          slug,
          content: body.current.json,
          contentHtml: body.current.html,
          status,
        },
        postId.current,
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      postId.current = result.id;
      if (status === "published") {
        toast.success("글을 발행했습니다");
        router.push(`/posts/${result.slug}`);
      } else {
        toast.success("임시저장했습니다");
      }
    });
  }

  return (
    <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
      <div className="grid gap-2">
        <Label htmlFor="title">제목</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="slug">주소</Label>
        <Input
          id="slug"
          value={slug}
          onChange={(e) => {
            slugEdited.current = true;
            setSlug(e.target.value);
          }}
        />
        <p className="text-muted-foreground text-xs">/posts/{slug || "주소"}</p>
      </div>
      <RichEditor onChange={(json, html) => (body.current = { json, html })} />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => submit("draft")}
        >
          임시저장
        </Button>
        <Button
          type="button"
          disabled={isPending}
          onClick={() => submit("published")}
        >
          발행
        </Button>
      </div>
    </form>
  );
}
