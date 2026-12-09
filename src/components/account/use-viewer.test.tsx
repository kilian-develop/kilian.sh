import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
const createClient = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClient(),
}));
const { useViewer } = await import("./use-viewer");

const profileQuery = vi.fn();
function client(user: { id: string } | null, profile: unknown = null) {
  profileQuery.mockResolvedValue({ data: profile, error: null });
  const b = {
    select: () => b,
    eq: (_c: string, id: string) => ({ maybeSingle: () => profileQuery(id) }),
  };
  return {
    auth: {
      getSession: async () => ({ data: { session: user ? { user } : null } }),
    },
    from: () => b,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  pathname = "/";
});

describe("useViewer", () => {
  it("starts loading, then reports a guest", async () => {
    createClient.mockReturnValue(client(null));
    const { result } = renderHook(() => useViewer());
    expect(result.current).toEqual({ status: "loading" });
    await waitFor(() => expect(result.current).toEqual({ status: "guest" }));
  });

  it("reports the reader's name, picture and admin role from their profile", async () => {
    createClient.mockReturnValue(
      client(
        { id: "u1" },
        {
          display_name: "kilian",
          avatar_url: "https://a/p.png",
          role: "admin",
        },
      ),
    );
    const { result } = renderHook(() => useViewer());
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "user",
        id: "u1",
        isAdmin: true,
        name: "kilian",
        avatarUrl: "https://a/p.png",
      }),
    );
    expect(profileQuery).toHaveBeenCalledWith("u1");
  });

  it("checks again after navigating, so a login done on another page shows up", async () => {
    createClient.mockReturnValue(client(null));
    const { result, rerender } = renderHook(() => useViewer());
    await waitFor(() => expect(result.current).toEqual({ status: "guest" }));
    createClient.mockReturnValue(
      client(
        { id: "u2" },
        { display_name: null, avatar_url: null, role: "user" },
      ),
    );
    pathname = "/admin";
    rerender();
    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: "user",
        id: "u2",
        name: "사용자",
        isAdmin: false,
      }),
    );
  });

  it("treats a missing Supabase setup as a guest", async () => {
    createClient.mockReturnValue(null);
    const { result } = renderHook(() => useViewer());
    await waitFor(() => expect(result.current).toEqual({ status: "guest" }));
  });
});
