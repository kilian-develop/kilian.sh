import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const publishPost = vi.fn();
const push = vi.fn();
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("@/app/admin/posts/actions", () => ({
  publishPost: (id: string) => publishPost(id),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast }));

const { PublishButton } = await import("./publish-button");

beforeEach(() => vi.clearAllMocks());

describe("PublishButton", () => {
  it("publishes after confirming and opens the public post", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    publishPost.mockResolvedValue({ ok: true });
    render(<PublishButton id="p1" slug="초안 글" />);
    fireEvent.click(screen.getByRole("button", { name: "발행하기" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        `/posts/${encodeURIComponent("초안 글")}`,
      ),
    );
    expect(publishPost).toHaveBeenCalledWith("p1");
    expect(toast.success).toHaveBeenCalledWith("글을 발행했습니다");
  });

  it("does nothing when the confirm is cancelled", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<PublishButton id="p1" slug="a" />);
    fireEvent.click(screen.getByRole("button", { name: "발행하기" }));
    expect(publishPost).not.toHaveBeenCalled();
  });

  it("shows the error and stays on the preview when publishing fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    publishPost.mockResolvedValue({ ok: false, error: "권한이 없습니다" });
    render(<PublishButton id="p1" slug="a" />);
    fireEvent.click(screen.getByRole("button", { name: "발행하기" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("권한이 없습니다"),
    );
    expect(push).not.toHaveBeenCalled();
  });
});
