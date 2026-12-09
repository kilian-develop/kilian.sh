import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const saveAbout = vi.fn();
const push = vi.fn();
vi.mock("./actions", () => ({
  saveAbout: (input: unknown) => saveAbout(input),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { AboutForm } = await import("./about-form");

const initial = {
  id: "a1",
  title: "소개",
  content: {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "기존 소개" }] },
    ],
  },
};

describe("AboutForm", () => {
  beforeEach(() => {
    saveAbout.mockReset();
    push.mockReset();
  });

  it("starts from the saved About page", async () => {
    render(<AboutForm initial={initial} />);
    expect(screen.getByLabelText("제목")).toHaveValue("소개");
    expect(await screen.findByText("기존 소개")).toBeInTheDocument();
  });

  it("saves and opens the About page", async () => {
    saveAbout.mockResolvedValue({ ok: true });
    render(<AboutForm initial={initial} />);
    await screen.findByText("기존 소개");
    await userEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(saveAbout).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "소개",
        contentHtml: expect.stringContaining("기존 소개"),
      }),
    );
    expect(push).toHaveBeenCalledWith("/about");
  });

  it("starts empty when there is no About page yet", () => {
    render(<AboutForm initial={null} />);
    expect(screen.getByLabelText("제목")).toHaveValue("소개");
  });
});
