"use client";

import type { JSONContent } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { useLeaveGuard } from "@/components/admin/use-leave-guard";
import { RichEditor } from "@/components/editor/rich-editor";
import { uploadFromBrowser } from "@/lib/posts/upload-from-browser";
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
  series: string | null;
  seriesOrder: number | null;
};

export function PostForm({ initial }: { initial?: PostFormInitial }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [series, setSeries] = useState(initial?.series ?? "");
  const [seriesOrder, setSeriesOrder] = useState(
    initial?.seriesOrder ? String(initial.seriesOrder) : "",
  );
  // An existing post keeps its address unless it is edited by hand (links to it may exist).
  const slugEdited = useRef(Boolean(initial));
  // Set after the first successful save, so later saves update the same post instead of inserting.
  const postId = useRef<string | undefined>(initial?.id);
  const body = useRef<{ json: JSONContent; html: string }>({
    json: initial?.content ?? { type: "doc" },
    html: initial?.contentHtml ?? "",
  });
  const isPublished = initial?.status === "published";

  // What was last saved (or loaded), to warn before leaving with unsaved changes.
  // The body's starting HTML is taken from the editor's first report, in its own format.
  const fields = [title, slug, tags, series, seriesOrder].join("\u0000");
  const savedFields = useRef(fields);
  const savedHtml = useRef<string | null>(null);
  useLeaveGuard(
    () =>
      fields !== savedFields.current ||
      (savedHtml.current !== null && body.current.html !== savedHtml.current),
  );

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugEdited.current) setSlug(value.trim() ? slugify(value) : "");
  }

  function submit(status: PostStatus) {
    const sentHtml = body.current.html;
    startTransition(async () => {
      const result = await savePost(
        {
          title,
          slug,
          content: body.current.json,
          contentHtml: sentHtml,
          status,
          tags: parseTagInput(tags),
          series: series.trim() || null,
          seriesOrder: seriesOrder.trim() ? Number(seriesOrder) : null,
        },
        postId.current,
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      postId.current = result.id;
      savedFields.current = fields;
      savedHtml.current = sentHtml;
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
      <div className="grid grid-cols-[1fr_7rem] gap-x-3 gap-y-2">
        <Label htmlFor="series">시리즈</Label>
        <Label htmlFor="series-order">순서</Label>
        <Input
          id="series"
          value={series}
          placeholder="동시성 제어"
          aria-describedby="series-help"
          onChange={(e) => setSeries(e.target.value)}
        />
        <Input
          id="series-order"
          type="number"
          min={1}
          max={999}
          inputMode="numeric"
          value={seriesOrder}
          onChange={(e) => setSeriesOrder(e.target.value)}
        />
        <p
          id="series-help"
          className="text-muted-foreground col-span-2 text-xs"
        >
          같은 이름의 글끼리 시리즈로 묶입니다. 순서를 비우면 발행 순서를
          따릅니다.
        </p>
      </div>
      <RichEditor
        value={initial?.content}
        onChange={(json, html) => {
          body.current = { json, html };
          savedHtml.current ??= html;
        }}
        uploadImage={(file) => uploadFromBrowser(file, slug)}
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
