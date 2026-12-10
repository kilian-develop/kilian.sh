import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Viewer } from "./use-viewer";

let viewer: Viewer = { status: "loading" };
let pathname = "/posts/a";
const push = vi.fn();
vi.mock("./use-viewer", () => ({ useViewer: () => viewer }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push }),
}));
const signOut = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signOut } }),
}));
const { AccountMenu } = await import("./account-menu");

const user = (isAdmin: boolean): Viewer => ({
  status: "user",
  id: "u1",
  isAdmin,
  name: "kilian",
  avatarUrl: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  pathname = "/posts/a";
  signOut.mockResolvedValue({ error: null });
});

describe("AccountMenu", () => {
  it("shows nothing while checking", () => {
    viewer = { status: "loading" };
    const { container } = render(<AccountMenu />);
    expect(container).toBeEmptyDOMElement();
  });

  it("offers guests a login link that comes back to this page", () => {
    viewer = { status: "guest" };
    render(<AccountMenu />);
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute(
      "href",
      "/login?next=%2Fposts%2Fa",
    );
  });

  it("does not loop back to the login page itself", () => {
    viewer = { status: "guest" };
    pathname = "/login";
    render(<AccountMenu />);
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("opens a menu with the admin dashboard for the admin", async () => {
    viewer = user(true);
    const u = userEvent.setup();
    render(<AccountMenu />);
    await u.click(
      await screen.findByRole("button", { name: "kilian 계정 메뉴" }),
    );
    expect(await screen.findByText("kilian")).toBeInTheDocument();
    await u.click(screen.getByRole("menuitem", { name: "관리자 화면" }));
    expect(push).toHaveBeenCalledWith("/admin");
  });

  it("has no dashboard entry for readers, and logs out with a full reload", async () => {
    viewer = user(false);
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const u = userEvent.setup();
    render(<AccountMenu />);
    await u.click(
      await screen.findByRole("button", { name: "kilian 계정 메뉴" }),
    );
    expect(screen.queryByRole("menuitem", { name: "관리자 화면" })).toBeNull();
    await u.click(await screen.findByRole("menuitem", { name: "로그아웃" }));
    expect(signOut).toHaveBeenCalled();
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith("/posts/a"));
    vi.unstubAllGlobals();
  });
});
