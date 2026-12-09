import { z } from "zod";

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
    .regex(SLUG_PATTERN, "주소는 소문자, 숫자, 한글, 하이픈만 쓸 수 있습니다"),
  content: z.unknown(),
  contentHtml: z.string().refine(hasBody, "본문을 입력하세요"),
  status: z.enum(["draft", "published"]),
});

export type PostInput = z.infer<typeof postInputSchema>;
