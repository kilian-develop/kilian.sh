import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const savePost = vi.fn();
const push = vi.fn();
vi.mock("../actions", () => ({
  savePost: (input: unknown, id?: string) => savePost(input, id),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { PostForm } = await import("./post-form");

describe("PostForm", () => {
  beforeEach(() => {
    savePost.mockReset();
    push.mockReset();
  });

  it("fills the slug from the title", async () => {
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("제목"), "Hello 세계");
    expect(screen.getByLabelText("주소")).toHaveValue("hello-세계");
  });

  it("stops syncing the slug after it is edited by hand", async () => {
    render(<PostForm />);
    const slug = screen.getByLabelText("주소");
    await userEvent.type(slug, "my-slug");
    await userEvent.type(screen.getByLabelText("제목"), "다른 제목");
    expect(slug).toHaveValue("my-slug");
  });

  it("publishes with status published and opens the post", async () => {
    savePost.mockResolvedValue({ ok: true, slug: "hello" });
    render(<PostForm />);
    await screen.findByRole("button", { name: "굵게" });
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "발행" }));
    expect(savePost).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Hello",
        slug: "hello",
        status: "published",
      }),
      undefined,
    );
    expect(push).toHaveBeenCalledWith("/posts/hello");
  });

  it("saves a draft with status draft and stays on the page", async () => {
    savePost.mockResolvedValue({ ok: true, slug: "hello" });
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    expect(savePost).toHaveBeenCalledWith(
      expect.objectContaining({ status: "draft" }),
      undefined,
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("updates the same post when saving a draft again, then publishing", async () => {
    savePost.mockResolvedValue({ ok: true, slug: "hello", id: "draft-1" });
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await userEvent.click(screen.getByRole("button", { name: "발행" }));
    expect(savePost).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ status: "draft" }),
      undefined,
    );
    expect(savePost).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ status: "published" }),
      "draft-1",
    );
  });

  it("sends tags parsed from the comma-separated input", async () => {
    savePost.mockResolvedValue({ ok: true, slug: "hello", id: "1" });
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    await userEvent.type(screen.getByLabelText("태그"), "Spring, MSA, spring");
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    expect(savePost).toHaveBeenCalledWith(
      expect.objectContaining({ tags: ["Spring", "MSA"] }),
      undefined,
    );
  });
});
