import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClient(),
}));
const { useCommentViewer } = await import("./use-comment-viewer");

const client = (user: { id: string } | null, isAdmin = false) => ({
  auth: { getUser: async () => ({ data: { user } }) },
  rpc: async () => ({ data: isAdmin, error: null }),
});

beforeEach(() => vi.clearAllMocks());

describe("useCommentViewer", () => {
  it("starts loading, then reports a guest", async () => {
    createClient.mockReturnValue(client(null));
    const { result } = renderHook(() => useCommentViewer());
    expect(result.current).toEqual({ status: "loading" });
    await waitFor(() => expect(result.current).toEqual({ status: "guest" }));
  });

  it("reports the logged-in reader and the admin flag", async () => {
    createClient.mockReturnValue(client({ id: "u1" }, true));
    const { result } = renderHook(() => useCommentViewer());
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "user",
        id: "u1",
        isAdmin: true,
      }),
    );
  });

  it("treats a missing Supabase setup as a guest", async () => {
    createClient.mockReturnValue(null);
    const { result } = renderHook(() => useCommentViewer());
    await waitFor(() => expect(result.current).toEqual({ status: "guest" }));
  });
});
