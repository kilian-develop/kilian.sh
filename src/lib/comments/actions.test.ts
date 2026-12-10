import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t) }));
const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));
const later: (() => unknown)[] = [];
vi.mock("next/server", () => ({
  after: (fn: () => unknown) => later.push(fn),
}));
const notifyNewComment = vi.fn();
let notifyConfig: object | null = { apiKey: "k", to: "me@x.test", from: "f" };
vi.mock("./notify", () => ({
  commentNotifyConfig: () => notifyConfig,
  notifyNewComment: (...a: unknown[]) => notifyNewComment(...a),
}));

const { addComment, deleteComment, editComment } = await import("./actions");
const { commentsTag } = await import("./cache-tags");

const insert = vi.fn();
const rpc = vi.fn();
const update = vi.fn();
const updateFilters: unknown[][] = [];
let updated: { data: unknown; error: unknown } = {
  data: [{ id: "c1" }],
  error: null,
};
function updateChain(values: unknown) {
  update(values);
  const b = {
    eq: (...a: unknown[]) => (updateFilters.push(a), b),
    select: async () => updated,
  };
  return b;
}
let user: { id: string } | null = { id: "u1" };

let commenterRole = "user";
function row(data: unknown) {
  const b = {
    select: () => b,
    eq: () => b,
    maybeSingle: async () => ({ data, error: null }),
  };
  return b;
}

beforeEach(() => {
  vi.clearAllMocks();
  later.length = 0;
  user = { id: "u1" };
  commenterRole = "user";
  notifyConfig = { apiKey: "k", to: "me@x.test", from: "f" };
  insert.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ error: null });
  updateFilters.length = 0;
  updated = { data: [{ id: "c1" }], error: null };
  createClient.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }) },
    from: (table: string) =>
      table === "comments"
        ? { insert, update: updateChain }
        : table === "posts"
          ? row({ title: "동시성", slug: "동시성-제어" })
          : row({ display_name: "독자", role: commenterRole }),
    rpc,
  });
});

describe("new comment email", () => {
  const run = async () => {
    for (const fn of later) await fn();
  };

  it("emails the admin after the response, with the post, author and a link to the comments", async () => {
    await addComment({ postId: "p1", parentId: "c1", body: " 답 " });
    expect(notifyNewComment).not.toHaveBeenCalled();
    await run();
    expect(notifyNewComment).toHaveBeenCalledWith(
      {
        postTitle: "동시성",
        postUrl: `https://kilian.sh/posts/${encodeURIComponent("동시성-제어")}#comments`,
        authorName: "독자",
        body: "답",
        isReply: true,
      },
      notifyConfig,
    );
  });

  it("stays quiet for the admin's own comments, when not configured, and when saving failed", async () => {
    commenterRole = "admin";
    await addComment({ postId: "p1", parentId: null, body: "x" });
    notifyConfig = null;
    commenterRole = "user";
    await addComment({ postId: "p1", parentId: null, body: "x" });
    notifyConfig = { apiKey: "k", to: "me", from: "f" };
    insert.mockResolvedValue({ error: { code: "23514", message: "no" } });
    await addComment({ postId: "p1", parentId: null, body: "x" });
    await run();
    expect(notifyNewComment).not.toHaveBeenCalled();
  });
});

describe("addComment", () => {
  it("saves a trimmed comment or reply and refreshes the page", async () => {
    expect(
      await addComment({ postId: "p1", parentId: null, body: "  질문  " }),
    ).toEqual({});
    expect(insert).toHaveBeenCalledWith({
      post_id: "p1",
      parent_id: null,
      body: "질문",
    });
    await addComment({ postId: "p1", parentId: "c1", body: "답" });
    expect(insert).toHaveBeenLastCalledWith({
      post_id: "p1",
      parent_id: "c1",
      body: "답",
    });
    expect(updateTag).toHaveBeenCalledTimes(2);
    expect(updateTag).toHaveBeenCalledWith(commentsTag("p1"));
  });

  it("asks to log in first", async () => {
    user = null;
    expect(
      await addComment({ postId: "p1", parentId: null, body: "x" }),
    ).toEqual({
      error: "로그인한 뒤 댓글을 쓸 수 있습니다",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a blank body before touching the database", async () => {
    expect(
      await addComment({ postId: "p1", parentId: null, body: "  " }),
    ).toEqual({
      error: "댓글 내용을 입력해 주세요",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("passes on the database's reason for a reply it refuses, and hides other errors", async () => {
    insert.mockResolvedValue({
      error: { code: "23514", message: "답글에는 답글을 달 수 없습니다" },
    });
    expect(
      await addComment({ postId: "p1", parentId: "r1", body: "x" }),
    ).toEqual({
      error: "답글에는 답글을 달 수 없습니다",
    });
    insert.mockResolvedValue({
      error: {
        code: "42501",
        message: "new row violates row-level security policy",
      },
    });
    expect(
      await addComment({ postId: "p1", parentId: null, body: "x" }),
    ).toEqual({
      error: "댓글을 저장하지 못했습니다",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("deleteComment", () => {
  it("deletes through delete_comment and refreshes the post's comments", async () => {
    expect(await deleteComment({ commentId: "c1", postId: "p1" })).toEqual({});
    expect(rpc).toHaveBeenCalledWith("delete_comment", { comment_id: "c1" });
    expect(updateTag).toHaveBeenCalledWith(commentsTag("p1"));
  });

  it("explains a refusal", async () => {
    rpc.mockResolvedValue({
      error: { code: "42501", message: "이 댓글을 지울 권한이 없습니다" },
    });
    expect(await deleteComment({ commentId: "c1", postId: "p1" })).toEqual({
      error: "이 댓글을 지울 권한이 없습니다",
    });
    user = null;
    expect(await deleteComment({ commentId: "c1", postId: "p1" })).toEqual({
      error: "로그인이 필요합니다",
    });
  });
});

describe("editComment", () => {
  it("saves the trimmed text of that comment and refreshes the post's comments", async () => {
    expect(
      await editComment({
        commentId: "c1",
        postId: "p1",
        body: "  고친 내용 ",
      }),
    ).toEqual({});
    expect(update).toHaveBeenCalledWith({ body: "고친 내용" });
    expect(updateFilters).toContainEqual(["id", "c1"]);
    expect(updateTag).toHaveBeenCalledWith(commentsTag("p1"));
  });

  it("refuses empty text, guests, and comments that are not the reader's own", async () => {
    expect(
      await editComment({ commentId: "c1", postId: "p1", body: "  " }),
    ).toEqual({
      error: expect.any(String),
    });
    updated = { data: [], error: null };
    expect(
      await editComment({ commentId: "c1", postId: "p1", body: "x" }),
    ).toEqual({
      error: "이 댓글은 고칠 수 없습니다",
    });
    user = null;
    expect(
      await editComment({ commentId: "c1", postId: "p1", body: "x" }),
    ).toEqual({
      error: "로그인이 필요합니다",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });
});
