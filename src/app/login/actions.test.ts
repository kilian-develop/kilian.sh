import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOAuth = vi.fn();
const createClient = vi.fn();
const redirect = vi.fn((to: string) => {
  throw new Error(`NEXT_REDIRECT ${to}`);
});
let origin: string | null = "http://localhost:3000";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(origin ? { origin } : {}),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { signInWithGoogle } = await import("./actions");

beforeEach(() => {
  vi.clearAllMocks();
  origin = "http://localhost:3000";
  createClient.mockResolvedValue({ auth: { signInWithOAuth } });
  signInWithOAuth.mockResolvedValue({
    data: { url: "https://accounts.google.test/o" },
    error: null,
  });
});

describe("signInWithGoogle", () => {
  it("starts Google OAuth with a callback on this site and goes to Google", async () => {
    await expect(signInWithGoogle("/preview/a")).rejects.toThrow(
      "NEXT_REDIRECT https://accounts.google.test/o",
    );
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "http://localhost:3000/auth/callback?next=%2Fpreview%2Fa",
      },
    });
  });

  it("leaves next out when there is none, and drops unsafe ones", async () => {
    await expect(signInWithGoogle(null)).rejects.toThrow("NEXT_REDIRECT");
    expect(signInWithOAuth.mock.calls[0][0].options.redirectTo).toBe(
      "http://localhost:3000/auth/callback",
    );
    await expect(signInWithGoogle("//evil.test")).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(signInWithOAuth.mock.calls[1][0].options.redirectTo).toBe(
      "http://localhost:3000/auth/callback",
    );
  });

  it("falls back to the site URL without an Origin header", async () => {
    origin = null;
    await expect(signInWithGoogle(null)).rejects.toThrow("NEXT_REDIRECT");
    expect(signInWithOAuth.mock.calls[0][0].options.redirectTo).toBe(
      "https://kilian.sh/auth/callback",
    );
  });

  it("reports a failure to start", async () => {
    signInWithOAuth.mockResolvedValue({
      data: { url: null },
      error: { message: "x" },
    });
    expect(await signInWithGoogle(null)).toEqual({
      error: "구글 로그인을 시작하지 못했습니다",
    });
  });
});
