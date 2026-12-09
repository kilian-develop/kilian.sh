/** Email to the blog owner when a reader comments, sent with Resend (https://resend.com). */

export type CommentNotifyConfig = { apiKey: string; to: string; from: string };

export type NewCommentNotice = {
  postTitle: string;
  postUrl: string;
  authorName: string;
  body: string;
  isReply: boolean;
};

const DEFAULT_FROM = "kilian.sh <onboarding@resend.dev>";

/** Off (null) until RESEND_API_KEY and COMMENT_NOTIFY_TO are set. */
export function commentNotifyConfig(
  env: Record<string, string | undefined> = process.env,
): CommentNotifyConfig | null {
  const apiKey = env.RESEND_API_KEY;
  const to = env.COMMENT_NOTIFY_TO;
  if (!apiKey || !to) return null;
  return { apiKey, to, from: env.COMMENT_NOTIFY_FROM || DEFAULT_FROM };
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;",
  );

/** Sends the email; never throws (a lost notice must not break commenting). */
export async function notifyNewComment(
  notice: NewCommentNotice,
  config: CommentNotifyConfig,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const kind = notice.isReply ? "답글" : "댓글";
  const subject = `[kilian.sh] 새 ${kind}: ${notice.postTitle}`;
  const text = `${notice.authorName}님이 "${notice.postTitle}"에 ${kind}을 남겼습니다.\n\n${notice.body}\n\n${notice.postUrl}`;
  const html = [
    `<p><strong>${escapeHtml(notice.authorName)}</strong>님이 <a href="${escapeHtml(notice.postUrl)}">${escapeHtml(notice.postTitle)}</a>에 ${kind}을 남겼습니다.</p>`,
    `<blockquote style="margin:16px 0;padding-left:12px;border-left:2px solid #ccc;color:#333">${escapeHtml(notice.body).replace(/\n/g, "<br>")}</blockquote>`,
    `<p><a href="${escapeHtml(notice.postUrl)}">댓글 보러 가기</a></p>`,
  ].join("");

  try {
    const res = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [config.to],
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      console.error(`댓글 알림 메일을 보내지 못했습니다: ${res.status}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("댓글 알림 메일을 보내지 못했습니다", error);
    return false;
  }
}
