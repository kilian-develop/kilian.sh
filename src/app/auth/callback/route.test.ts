import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForSession = vi.fn();
const rpc = vi.fn();
const createClient = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { GET } = await import("./route");

const call = (query: string) =>
  GET(new NextRequest(`http://localhost:3000/auth/callback${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  createClient.mockResolvedValue({ auth: { exchangeCodeForSession }, rpc });
  exchangeCodeForSession.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: false, error: null });
});

describe("GET /auth/callback", () => {
  it("finishes the sign-in and returns to next", async () => {
    const res = await call("?code=c1&next=%2Fpreview%2Fa");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("c1");
    expect(res.headers.get("location")).toBe("http://localhost:3000/preview/a");
  });

  it("sends admins to the dashboard and readers home when there is no next", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    expect((await call("?code=c")).headers.get("location")).toBe(
      "http://localhost:3000/admin",
    );
    rpc.mockResolvedValue({ data: false, error: null });
    expect((await call("?code=c")).headers.get("location")).toBe(
      "http://localhost:3000/",
    );
  });

  it("never redirects off the site", async () => {
    const res = await call("?code=c&next=%2F%2Fevil.test");
    expect(res.headers.get("location")).toBe("http://localhost:3000/admin");
  });

  it("goes back to login with an error when the code is missing or rejected", async () => {
    expect((await call("")).headers.get("location")).toBe(
      "http://localhost:3000/login?error=google",
    );
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    exchangeCodeForSession.mockResolvedValue({ error: { message: "bad" } });
    expect((await call("?code=c")).headers.get("location")).toBe(
      "http://localhost:3000/login?error=google",
    );
  });
});
