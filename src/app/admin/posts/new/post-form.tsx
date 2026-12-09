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
import { parseTagInput } from "@/lib/posts/tags";
import { savePost } from "../actions";

/** An existing post opened for editing. */
export type PostFormInitial = {
  id: string;
  title: string;
  slug: string;
  tags: string[];
  content: JSONContent;
  contentHtml: string;
  status: PostStatus;
};

export function PostForm({ initial }: { initial?: PostFormInitial }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  // An existing post keeps its address unless it is edited by hand (links to it may exist).
  const slugEdited = useRef(Boolean(initial));
  // Set after the first successful save, so later saves update the same post instead of inserting.
  const postId = useRef<string | undefined>(initial?.id);
  const body = useRef<{ json: JSONContent; html: string }>({
    json: initial?.content ?? { type: "doc" },
    html: initial?.contentHtml ?? "",
  });
  const isPublished = initial?.status === "published";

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
          tags: parseTagInput(tags),
        },
        postId.current,
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      postId.current = result.id;
      if (isPublished) {
        toast.success("저장했습니다");
        router.refresh();
      } else if (status === "published") {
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
      <div className="grid gap-2">
        <Label htmlFor="tags">태그</Label>
        <Input
          id="tags"
          value={tags}
          placeholder="Spring, Kafka"
          aria-describedby="tags-help"
          onChange={(e) => setTags(e.target.value)}
        />
        <p id="tags-help" className="text-muted-foreground text-xs">
          쉼표로 구분, 최대 10개. 첫 번째 태그가 이전/다음 글의 기준이 됩니다.
        </p>
      </div>
      <RichEditor
        value={initial?.content}
        onChange={(json, html) => (body.current = { json, html })}
      />
      <div className="flex justify-end gap-2">
        {isPublished ? (
          <Button
            type="button"
            disabled={isPending}
            onClick={() => submit("published")}
          >
            저장
          </Button>
        ) : (
          <>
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
          </>
        )}
      </div>
    </form>
  );
}
