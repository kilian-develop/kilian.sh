import { describe, expect, it, vi } from "vitest";
import { checkAdminAccess } from "./admin";

function fakeClient(
  user: { id: string } | null,
  isAdmin: boolean | null,
  rpcError = false,
) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    },
    rpc: vi
      .fn()
      .mockResolvedValue(
        rpcError
          ? { data: null, error: { message: "boom" } }
          : { data: isAdmin, error: null },
      ),
  };
}

describe("checkAdminAccess", () => {
  it("asks a logged-out visitor to log in", async () => {
    expect(await checkAdminAccess(fakeClient(null, null))).toBe("login");
  });

  it("forbids a logged-in user who is not an admin", async () => {
    expect(await checkAdminAccess(fakeClient({ id: "u" }, false))).toBe(
      "forbidden",
    );
  });

  it("forbids when the admin check itself fails", async () => {
    expect(await checkAdminAccess(fakeClient({ id: "u" }, null, true))).toBe(
      "forbidden",
    );
  });

  it("lets an admin in", async () => {
    const client = fakeClient({ id: "a" }, true);
    expect(await checkAdminAccess(client)).toBe("ok");
    expect(client.rpc).toHaveBeenCalledWith("is_admin");
  });
});
