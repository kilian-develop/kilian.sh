import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/site-settings", () => ({
  getSiteIntro: async () => "저장된 소개",
}));

const { default: PrivacyPage, generateMetadata } = await import("./page");

describe("privacy policy page", () => {
  it("says what Google sign-in collects, why, where it is kept and how to ask for deletion", () => {
    render(<PrivacyPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "개인정보처리방침" }),
    ).toBeInTheDocument();
    for (const section of [
      "수집하는 정보",
      "이용 목적",
      "보관 위치와 처리 위탁",
      "보관 기간과 삭제",
      "쿠키와 브라우저 저장소",
      "문의",
    ]) {
      expect(
        screen.getByRole("heading", { level: 2, name: section }),
      ).toBeInTheDocument();
    }
    expect(
      screen.getByText(/이메일 주소, 이름, 프로필 사진/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "audrb96@gmail.com" }),
    ).toHaveAttribute("href", "mailto:audrb96@gmail.com");
  });

  it("has its own canonical address", async () => {
    const metadata = await generateMetadata();
    expect(metadata.alternates?.canonical).toBe("/privacy");
  });
});
