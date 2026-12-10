import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const savePost = vi.fn();
const push = vi.fn();
vi.mock("../actions", () => ({
  savePost: (input: unknown, id?: string) => savePost(input, id),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));
const uploadFromBrowser = vi.fn();
vi.mock("@/lib/posts/upload-from-browser", () => ({
  uploadFromBrowser: (...a: unknown[]) => uploadFromBrowser(...a),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { PostForm } = await import("./post-form");

describe("PostForm", () => {
  beforeEach(() => {
    savePost.mockReset();
    push.mockReset();
  });

  it("uploads editor images into the post's folder", async () => {
    uploadFromBrowser.mockResolvedValue({
      ok: true,
      url: "https://cdn.test/a.png",
    });
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("주소"), "my-post");
    const file = new File(["x"], "a.png", { type: "image/png" });
    await userEvent.upload(await screen.findByLabelText("이미지 파일"), file);
    expect(uploadFromBrowser).toHaveBeenCalledWith(file, "my-post");
  });

  it("warns before leaving only while there are unsaved changes", async () => {
    const unload = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    savePost.mockResolvedValue({ ok: true, slug: "hello", id: "1" });
    render(<PostForm />);
    await screen.findByRole("button", { name: "굵게" });
    expect(unload()).toBe(false);
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    expect(unload()).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await vi.waitFor(() => expect(unload()).toBe(false));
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

  it("sends the series name and order, or clears them when left empty", async () => {
    savePost.mockResolvedValue({ ok: true, slug: "hello", id: "1" });
    render(<PostForm />);
    await userEvent.type(screen.getByLabelText("제목"), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    expect(savePost).toHaveBeenLastCalledWith(
      expect.objectContaining({ series: null, seriesOrder: null }),
      undefined,
    );
    await userEvent.type(screen.getByLabelText("시리즈"), "동시성 제어");
    await userEvent.type(screen.getByLabelText("순서"), "2");
    await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
    expect(savePost).toHaveBeenLastCalledWith(
      expect.objectContaining({ series: "동시성 제어", seriesOrder: 2 }),
      "1",
    );
  });

  describe("editing an existing post", () => {
    const initial = {
      id: "p1",
      title: "기존 글",
      slug: "기존-글",
      tags: ["Spring", "Redis"],
      content: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "본문" }] },
        ],
      },
      contentHtml: "<p>본문</p>",
      status: "published" as const,
      series: "캐시",
      seriesOrder: 3,
    };

    it("starts from the post's title, address and tags, and keeps the address in sync no more", async () => {
      render(<PostForm initial={initial} />);
      expect(screen.getByLabelText("제목")).toHaveValue("기존 글");
      expect(screen.getByLabelText("주소")).toHaveValue("기존-글");
      expect(screen.getByLabelText("태그")).toHaveValue("Spring, Redis");
      expect(screen.getByLabelText("시리즈")).toHaveValue("캐시");
      expect(screen.getByLabelText("순서")).toHaveValue(3);
      await userEvent.type(screen.getByLabelText("제목"), "!");
      expect(screen.getByLabelText("주소")).toHaveValue("기존-글");
    });

    it("saves a published post in place, staying published, without a draft button", async () => {
      savePost.mockResolvedValue({ ok: true, slug: "기존-글", id: "p1" });
      render(<PostForm initial={initial} />);
      expect(screen.queryByRole("button", { name: "임시저장" })).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "저장" }));
      expect(savePost).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "기존 글",
          status: "published",
          tags: ["Spring", "Redis"],
        }),
        "p1",
      );
    });

    it("offers draft and publish for a draft, both on the same post", async () => {
      savePost.mockResolvedValue({ ok: true, slug: "기존-글", id: "p1" });
      render(<PostForm initial={{ ...initial, status: "draft" }} />);
      await userEvent.click(screen.getByRole("button", { name: "임시저장" }));
      expect(savePost).toHaveBeenCalledWith(
        expect.objectContaining({ status: "draft" }),
        "p1",
      );
      await userEvent.click(screen.getByRole("button", { name: "발행" }));
      expect(savePost).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "published" }),
        "p1",
      );
    });
  });
});
