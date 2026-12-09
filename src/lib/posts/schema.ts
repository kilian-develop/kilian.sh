import { z } from "zod";
import { ABOUT_SLUG } from "@/lib/site";

export const SLUG_PATTERN = /^[a-z0-9가-힣]+(?:-[a-z0-9가-힣]+)*$/;

/** True when the editor HTML has no visible text and no images. */
function hasBody(html: string): boolean {
  if (/<img\b/i.test(html)) return true;
  return (
    html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim().length > 0
  );
}

export const postInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "제목을 입력하세요")
    .max(200, "제목은 200자 이하여야 합니다"),
  slug: z
    .string()
    .regex(SLUG_PATTERN, "주소는 소문자, 숫자, 한글, 하이픈만 쓸 수 있습니다")
    .refine((slug) => slug !== ABOUT_SLUG, "about은 소개 페이지용 주소입니다"),
  content: z.unknown(),
  contentHtml: z.string().refine(hasBody, "본문을 입력하세요"),
  status: z.enum(["draft", "published"]),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, "빈 태그는 쓸 수 없습니다")
        .max(30, "태그는 30자 이하여야 합니다"),
    )
    .max(10, "태그는 10개까지 붙일 수 있습니다")
    .default([]),
  /** undefined keeps the current series; null or a blank name takes the post out of it. */
  series: z
    .string()
    .trim()
    .max(60, "시리즈 이름은 60자 이하여야 합니다")
    .nullish()
    .transform((name) => (name === undefined ? undefined : name || null)),
  seriesOrder: z
    .number({ message: "시리즈 순서는 1~999 사이의 정수여야 합니다" })
    .int("시리즈 순서는 1~999 사이의 정수여야 합니다")
    .min(1, "시리즈 순서는 1~999 사이의 정수여야 합니다")
    .max(999, "시리즈 순서는 1~999 사이의 정수여야 합니다")
    .nullish(),
});

/** What the form sends: tags may be omitted. */
export type PostInput = z.input<typeof postInputSchema>;

export const aboutInputSchema = postInputSchema.pick({
  title: true,
  content: true,
  contentHtml: true,
});

export type AboutInput = z.input<typeof aboutInputSchema>;
