import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const saveSiteIntro = vi.fn();
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("./actions", () => ({
  saveSiteIntro: (intro: string) => saveSiteIntro(intro),
}));
vi.mock("sonner", () => ({ toast }));

const { SiteIntroForm } = await import("./site-intro-form");

describe("SiteIntroForm", () => {
  beforeEach(() => {
    saveSiteIntro.mockReset();
    toast.success.mockReset();
    toast.error.mockReset();
  });

  it("saves the edited intro", async () => {
    saveSiteIntro.mockResolvedValue({ ok: true });
    render(<SiteIntroForm initial="옛 소개" />);
    const field = screen.getByLabelText("첫 화면 소개 문구");
    expect(field).toHaveValue("옛 소개");
    await userEvent.clear(field);
    await userEvent.type(field, "새 소개");
    await userEvent.click(
      screen.getByRole("button", { name: "소개 문구 저장" }),
    );
    expect(saveSiteIntro).toHaveBeenCalledWith("새 소개");
    expect(toast.success).toHaveBeenCalledWith("소개 문구를 저장했습니다");
  });

  it("shows the error when saving fails", async () => {
    saveSiteIntro.mockResolvedValue({ ok: false, error: "권한이 없습니다" });
    render(<SiteIntroForm initial="옛 소개" />);
    await userEvent.click(
      screen.getByRole("button", { name: "소개 문구 저장" }),
    );
    expect(toast.error).toHaveBeenCalledWith("권한이 없습니다");
  });
});
