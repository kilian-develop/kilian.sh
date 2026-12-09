import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const unpublishPost = vi.fn();
const deletePost = vi.fn();
const push = vi.fn();
const refresh = vi.fn();
vi.mock("./actions", () => ({
  unpublishPost: (id: string) => unpublishPost(id),
  deletePost: (id: string, t: string) => deletePost(id, t),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("sonner", () => ({ toast }));

const { PostDangerZone } = await import("./post-danger-zone");

beforeEach(() => {
  vi.clearAllMocks();
  unpublishPost.mockResolvedValue({ ok: true });
  deletePost.mockResolvedValue({ ok: true });
});

describe("PostDangerZone", () => {
  it("unpublishes a published post after confirming", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<PostDangerZone id="p1" title="첫 글" status="published" />);
    await userEvent.click(
      screen.getByRole("button", { name: "비공개로 전환" }),
    );
    expect(unpublishPost).toHaveBeenCalledWith("p1");
    expect(refresh).toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("has nothing to unpublish for a draft", () => {
    render(<PostDangerZone id="p1" title="첫 글" status="draft" />);
    expect(screen.queryByRole("button", { name: "비공개로 전환" })).toBeNull();
  });

  it("enables delete only once the exact title is typed, then goes to the dashboard", async () => {
    render(<PostDangerZone id="p1" title="첫 글" status="draft" />);
    const button = screen.getByRole("button", { name: "완전히 삭제" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/삭제하려면 제목/), "첫 글");
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(deletePost).toHaveBeenCalledWith("p1", "첫 글");
    expect(push).toHaveBeenCalledWith("/admin");
  });

  it("shows a refusal and stays", async () => {
    deletePost.mockResolvedValue({
      ok: false,
      error: "제목이 일치하지 않습니다",
    });
    render(<PostDangerZone id="p1" title="첫 글" status="draft" />);
    await userEvent.type(screen.getByLabelText(/삭제하려면 제목/), "첫 글");
    await userEvent.click(screen.getByRole("button", { name: "완전히 삭제" }));
    expect(toast.error).toHaveBeenCalledWith("제목이 일치하지 않습니다");
    expect(push).not.toHaveBeenCalled();
  });
});
