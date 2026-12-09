import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
const rpc = vi.fn();
const createSupabaseClient = vi.fn<(...args: unknown[]) => { rpc: typeof rpc }>(
  () => ({ rpc }),
);
let env: { url: string; anonKey: string } | null = {
  url: "http://sb",
  anonKey: "anon",
};

vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => createSupabaseClient(...args),
}));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => env }));

const { POST } = await import("./route");
const call = (auth?: string) =>
  POST(
    new Request("http://x/api/revalidate", {
      method: "POST",
      headers: auth ? { Authorization: auth } : {},
    }),
  );

describe("POST /api/revalidate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env = { url: "http://sb", anonKey: "anon" };
  });

  it("401 without a bearer token", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Basic abc")).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("403 when the token is not an admin's", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    expect((await call("Bearer user-token")).status).toBe(403);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("403 when the check fails (bad token)", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "JWT expired" } });
    expect((await call("Bearer bad")).status).toBe(403);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("refreshes the posts cache for an admin", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const res = await call("Bearer admin-token");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: true });
    expect(rpc).toHaveBeenCalledWith("is_admin");
    expect(createSupabaseClient.mock.calls[0][2]).toMatchObject({
      global: { headers: { Authorization: "Bearer admin-token" } },
    });
    expect(revalidateTag).toHaveBeenCalledWith("posts", { expire: 0 });
  });

  it("503 when Supabase is not set up", async () => {
    env = null;
    expect((await call("Bearer t")).status).toBe(503);
  });
});
