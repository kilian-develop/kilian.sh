import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommentThread, ThreadComment } from "@/lib/comments/thread";

const addComment = vi.fn();
const deleteComment = vi.fn();
const editComment = vi.fn();
vi.mock("@/lib/comments/actions", () => ({
  addComment: (i: unknown) => addComment(i),
  deleteComment: (i: unknown) => deleteComment(i),
  editComment: (i: unknown) => editComment(i),
}));

const { CommentList } = await import("./comment-list");

const c = (
  p: Partial<ThreadComment> & Pick<ThreadComment, "id">,
): ThreadComment => ({
  userId: "u1",
  author: { name: "독자", avatarUrl: null, isAdmin: false },
  body: "본문",
  createdAt: "2026-12-01T03:00:00Z",
  deleted: false,
  editedAt: null,
  replies: [],
  ...p,
});

const thread: CommentThread = {
  count: 3,
  comments: [
    c({
      id: "q",
      body: "질문입니다\n두 번째 줄",
      replies: [
        c({
          id: "a",
          userId: "admin",
          author: { name: "kilian", avatarUrl: null, isAdmin: true },
          body: "답변입니다",
        }),
      ],
    }),
    c({
      id: "other",
      userId: "u2",
      author: { name: "다른 사람", avatarUrl: null, isAdmin: false },
      body: "다른 댓글",
    }),
    c({
      id: "gone",
      userId: null,
      author: null,
      body: "",
      deleted: true,
      replies: [c({ id: "g-r", body: "남은 답글" })],
    }),
  ],
};

const props = {
  thread,
  postId: "p1",
  loginHref: "/login?next=%2Fposts%2Fx%23comments",
};

beforeEach(() => {
  vi.clearAllMocks();
  addComment.mockResolvedValue({});
  deleteComment.mockResolvedValue({});
  editComment.mockResolvedValue({});
});

describe("CommentList", () => {
  it("shows the count, comments with replies nested under them, and keeps line breaks", () => {
    render(<CommentList {...props} viewer={{ status: "guest" }} />);
    expect(
      screen.getByRole("heading", { name: "댓글 3개" }),
    ).toBeInTheDocument();
    const question = screen.getByText(/질문입니다/).closest("li")!;
    expect(within(question).getByText("답변입니다")).toBeInTheDocument();
    expect(screen.getByText(/질문입니다/)).toHaveClass("whitespace-pre-wrap");
    expect(within(question).getByText("글쓴이")).toBeInTheDocument();
    expect(screen.getByText("삭제된 댓글입니다")).toBeInTheDocument();
  });

  it("invites guests to log in with Google and offers no buttons", () => {
    render(<CommentList {...props} viewer={{ status: "guest" }} />);
    expect(
      screen.getByRole("link", { name: "구글로 로그인하고 댓글 쓰기" }),
    ).toHaveAttribute("href", props.loginHref);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /답글|삭제/ })).toBeNull();
  });

  it("shows neither form nor login link while it is still checking who is reading", () => {
    render(<CommentList {...props} viewer={{ status: "loading" }} />);
    expect(screen.queryByRole("link", { name: /로그인/ })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("lets a reader reply only to top-level comments and delete only their own", () => {
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "u1", isAdmin: false }}
      />,
    );
    // reply buttons: the two live top-level comments, not replies nor the deleted one
    expect(screen.getAllByRole("button", { name: "답글" })).toHaveLength(2);
    // own: "q" and "g-r"
    expect(screen.getAllByRole("button", { name: "삭제" })).toHaveLength(2);
  });

  it("lets the admin delete every live comment", () => {
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "admin", isAdmin: true }}
      />,
    );
    expect(screen.getAllByRole("button", { name: "삭제" })).toHaveLength(4);
  });

  it("posts a new comment and clears the box", async () => {
    const user = userEvent.setup();
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "u1", isAdmin: false }}
      />,
    );
    const box = screen.getByRole("textbox", { name: "댓글" });
    await user.type(box, "좋은 글 감사합니다");
    await user.click(screen.getByRole("button", { name: "댓글 남기기" }));
    expect(addComment).toHaveBeenCalledWith({
      postId: "p1",
      parentId: null,
      body: "좋은 글 감사합니다",
    });
    expect(box).toHaveValue("");
  });

  it("opens a reply box under the comment and sends it as a reply", async () => {
    const user = userEvent.setup();
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "u1", isAdmin: false }}
      />,
    );
    await user.click(screen.getAllByRole("button", { name: "답글" })[0]);
    await user.type(screen.getByRole("textbox", { name: "답글" }), "저도요");
    await user.click(screen.getByRole("button", { name: "답글 남기기" }));
    expect(addComment).toHaveBeenCalledWith({
      postId: "p1",
      parentId: "q",
      body: "저도요",
    });
    expect(screen.queryByRole("textbox", { name: "답글" })).toBeNull();
  });

  it("shows why a comment was not saved and keeps the text", async () => {
    addComment.mockResolvedValue({ error: "댓글을 저장하지 못했습니다" });
    const user = userEvent.setup();
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "u1", isAdmin: false }}
      />,
    );
    await user.type(screen.getByRole("textbox", { name: "댓글" }), "안녕");
    await user.click(screen.getByRole("button", { name: "댓글 남기기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "댓글을 저장하지 못했습니다",
    );
    expect(screen.getByRole("textbox", { name: "댓글" })).toHaveValue("안녕");
  });

  it("asks before deleting", async () => {
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const user = userEvent.setup();
    render(
      <CommentList
        {...props}
        viewer={{ status: "user", id: "u1", isAdmin: false }}
      />,
    );
    const del = screen.getAllByRole("button", { name: "삭제" })[0];
    await user.click(del);
    expect(deleteComment).not.toHaveBeenCalled();
    await user.click(del);
    expect(deleteComment).toHaveBeenCalledWith({
      commentId: "q",
      postId: "p1",
    });
    confirm.mockRestore();
  });

  describe("editing", () => {
    const reader = { status: "user" as const, id: "u1", isAdmin: false };
    const admin = { status: "user" as const, id: "admin", isAdmin: true };

    it("offers 수정 only on the reader's own live comments, not even the admin's on others", () => {
      const { unmount } = render(<CommentList {...props} viewer={reader} />);
      const mine = screen.getAllByRole("article", { name: /^독자의 댓글/ })[0];
      expect(
        within(mine).getByRole("button", { name: "수정" }),
      ).toBeInTheDocument();
      const others = screen.getByRole("article", { name: "다른 사람의 댓글" });
      expect(within(others).queryByRole("button", { name: "수정" })).toBeNull();
      unmount();
      render(<CommentList {...props} viewer={admin} />);
      const theirs = screen.getAllByRole("article", {
        name: /^독자의 댓글/,
      })[0];
      expect(within(theirs).queryByRole("button", { name: "수정" })).toBeNull();
    });

    it("edits in place with the current text and saves", async () => {
      render(<CommentList {...props} viewer={reader} />);
      const mine = screen.getAllByRole("article", { name: /^독자의 댓글/ })[0];
      await userEvent.click(within(mine).getByRole("button", { name: "수정" }));
      const box = screen.getByLabelText("댓글 수정");
      expect(box).toHaveValue("질문입니다\n두 번째 줄");
      await userEvent.clear(box);
      await userEvent.type(box, "고친 질문");
      await userEvent.click(screen.getByRole("button", { name: "수정 완료" }));
      expect(editComment).toHaveBeenCalledWith({
        commentId: "q",
        postId: "p1",
        body: "고친 질문",
      });
      await vi.waitFor(() =>
        expect(screen.queryByLabelText("댓글 수정")).toBeNull(),
      );
    });

    it("keeps the box open with the reason when saving fails, and cancels back", async () => {
      editComment.mockResolvedValue({ error: "이 댓글은 고칠 수 없습니다" });
      render(<CommentList {...props} viewer={reader} />);
      const mine = screen.getAllByRole("article", { name: /^독자의 댓글/ })[0];
      await userEvent.click(within(mine).getByRole("button", { name: "수정" }));
      await userEvent.type(screen.getByLabelText("댓글 수정"), "!");
      await userEvent.click(screen.getByRole("button", { name: "수정 완료" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "이 댓글은 고칠 수 없습니다",
      );
      await userEvent.click(screen.getByRole("button", { name: "취소" }));
      expect(screen.queryByLabelText("댓글 수정")).toBeNull();
      expect(screen.getByText(/질문입니다/)).toBeInTheDocument();
    });

    it("marks an edited comment", () => {
      render(
        <CommentList
          {...props}
          thread={{
            count: 1,
            comments: [c({ id: "x", editedAt: "2026-12-02T00:00:00Z" })],
          }}
          viewer={{ status: "guest" }}
        />,
      );
      expect(screen.getByText("(수정됨)")).toBeInTheDocument();
    });
  });
});
