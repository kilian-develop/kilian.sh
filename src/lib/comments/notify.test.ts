import { describe, expect, it, vi } from "vitest";
import { commentNotifyConfig, notifyNewComment } from "./notify";

const comment = {
  postTitle: "동시성 <제어>",
  postUrl: "https://kilian.sh/posts/a#comments",
  authorName: "독자",
  body: "질문 <script>있어요</script>\n둘째 줄",
  isReply: false,
};

describe("commentNotifyConfig", () => {
  it("is off until an API key and a recipient are set, with a default sender", () => {
    expect(commentNotifyConfig({})).toBeNull();
    expect(commentNotifyConfig({ RESEND_API_KEY: "k" })).toBeNull();
    expect(
      commentNotifyConfig({
        RESEND_API_KEY: "k",
        COMMENT_NOTIFY_TO: "me@x.test",
      }),
    ).toEqual({
      apiKey: "k",
      to: "me@x.test",
      from: "kilian.sh <onboarding@resend.dev>",
    });
    expect(
      commentNotifyConfig({
        RESEND_API_KEY: "k",
        COMMENT_NOTIFY_TO: "me@x.test",
        COMMENT_NOTIFY_FROM: "a <a@b.c>",
      })?.from,
    ).toBe("a <a@b.c>");
  });
});

describe("notifyNewComment", () => {
  const config = {
    apiKey: "key",
    to: "me@x.test",
    from: "kilian.sh <onboarding@resend.dev>",
  };

  it("sends one email through Resend with the post, author, escaped text and a link", async () => {
    const fetch = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await notifyNewComment(comment, config, fetch)).toBe(true);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer key" });
    const sent = JSON.parse(String(init.body));
    expect(sent).toMatchObject({ from: config.from, to: ["me@x.test"] });
    expect(sent.subject).toBe("[kilian.sh] 새 댓글: 동시성 <제어>");
    expect(sent.text).toContain("독자");
    expect(sent.text).toContain(comment.postUrl);
    expect(sent.html).toContain(
      "질문 &lt;script&gt;있어요&lt;/script&gt;<br>둘째 줄",
    );
    expect(sent.html).toContain("동시성 &lt;제어&gt;");
    expect(sent.html).not.toContain("<script>");
  });

  it("says 답글 for a reply", async () => {
    const fetch = vi.fn(async () => new Response("{}"));
    await notifyNewComment({ ...comment, isReply: true }, config, fetch);
    expect(
      JSON.parse(
        String(
          (fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body,
        ),
      ).subject,
    ).toBe("[kilian.sh] 새 답글: 동시성 <제어>");
  });

  it("reports failure instead of throwing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await notifyNewComment(
        comment,
        config,
        async () => new Response("bad", { status: 403 }),
      ),
    ).toBe(false);
    expect(
      await notifyNewComment(comment, config, async () => {
        throw new Error("network");
      }),
    ).toBe(false);
    error.mockRestore();
  });
});
