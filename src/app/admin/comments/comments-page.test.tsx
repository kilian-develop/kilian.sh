import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminComment } from "@/lib/comments/admin";

vi.mock("server-only", () => ({}));
const getRecentComments = vi.fn<() => Promise<AdminComment[]>>();
vi.mock("@/lib/comments/admin", () => ({
  getRecentComments: () => getRecentComments(),
}));
const deleteComment = vi.fn();
vi.mock("@/lib/comments/actions", () => ({
  deleteComment: (input: unknown) => deleteComment(input),
}));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: (m: string) => toastError(m) },
}));

const { default: AdminCommentsPage } = await import("./page");

const c: AdminComment = {
  id: "c1",
  postId: "p1",
  postTitle: "동시성 제어",
  postSlug: "동시성-제어",
  authorName: "독자",
  body: "질문 있어요",
  createdAt: "2026-12-10T01:00:00Z",
  isReply: true,
};

beforeEach(() => vi.clearAllMocks());

describe("admin comments page", () => {
  it("lists recent comments with author, post link and whether it is a reply", async () => {
    getRecentComments.mockResolvedValue([c]);
    render(await AdminCommentsPage());
    expect(screen.getByText("질문 있어요")).toBeInTheDocument();
    expect(screen.getByText("독자")).toBeInTheDocument();
    expect(screen.getByText("답글")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "동시성 제어" })).toHaveAttribute(
      "href",
      `/posts/${encodeURIComponent("동시성-제어")}#comments`,
    );
  });

  it("says so when there are no comments", async () => {
    getRecentComments.mockResolvedValue([]);
    render(await AdminCommentsPage());
    expect(screen.getByText("아직 댓글이 없습니다.")).toBeInTheDocument();
  });

  it("deletes a comment after confirming, then refreshes", async () => {
    getRecentComments.mockResolvedValue([c]);
    deleteComment.mockResolvedValue({});
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(await AdminCommentsPage());
    await userEvent.click(
      screen.getByRole("button", { name: "독자의 댓글 삭제" }),
    );
    expect(confirm).toHaveBeenCalled();
    expect(deleteComment).toHaveBeenCalledWith({
      commentId: "c1",
      postId: "p1",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the comment when the answer is no, and shows a failure", async () => {
    getRecentComments.mockResolvedValue([c]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(await AdminCommentsPage());
    await userEvent.click(
      screen.getByRole("button", { name: "독자의 댓글 삭제" }),
    );
    expect(deleteComment).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    deleteComment.mockResolvedValue({ error: "댓글을 지우지 못했습니다" });
    await userEvent.click(
      screen.getByRole("button", { name: "독자의 댓글 삭제" }),
    );
    expect(toastError).toHaveBeenCalledWith("댓글을 지우지 못했습니다");
  });
});
