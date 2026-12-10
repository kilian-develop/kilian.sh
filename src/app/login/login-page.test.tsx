import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./google-button", () => ({
  GoogleSignInButton: ({ next }: { next: string | null }) => (
    <button type="button" data-next={next ?? ""}>
      구글로 로그인
    </button>
  ),
}));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "u", anonKey: "k" }),
}));
vi.mock("./actions", () => ({ signInWithGoogle: vi.fn() }));

const { default: LoginPage } = await import("./page");

describe("login page", () => {
  it("offers Google sign-in only, with no email or password fields", async () => {
    render(
      <LoginPage
        params={Promise.resolve({})}
        searchParams={Promise.resolve({ next: "/admin" })}
      />,
    );
    await screen.findByRole("button", { name: "구글로 로그인" });
    expect(screen.queryByLabelText(/이메일/)).toBeNull();
    expect(screen.queryByLabelText(/비밀번호/)).toBeNull();
    expect(screen.queryByText(/이메일로 로그인/)).toBeNull();
  });
});
