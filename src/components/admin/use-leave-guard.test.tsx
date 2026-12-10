import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLeaveGuard } from "./use-leave-guard";

let dirty = true;
function Page() {
  useLeaveGuard(() => dirty);
  return (
    <>
      <a href="/elsewhere">다른 곳</a>
      <a href="#section">같은 페이지</a>
      <a href="/new-tab" target="_blank">
        새 탭
      </a>
    </>
  );
}
const unload = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};
const click = (name: string) => !fireEvent.click(screen.getByText(name)); // true = prevented

afterEach(() => {
  dirty = true;
  vi.restoreAllMocks();
});

describe("useLeaveGuard", () => {
  it("asks the browser to warn before closing or reloading with unsaved changes", () => {
    render(<Page />);
    expect(unload()).toBe(true);
    dirty = false;
    expect(unload()).toBe(false);
  });

  it("asks before following a link away, and stays when the answer is no", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Page />);
    expect(click("다른 곳")).toBe(true);
    expect(confirm).toHaveBeenCalledWith(
      "저장하지 않은 내용이 있습니다. 이 페이지를 떠날까요?",
    );
    confirm.mockReturnValue(true);
    expect(click("다른 곳")).toBe(false);
  });

  it("does not ask for links within the page, new tabs, or when nothing changed", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Page />);
    click("같은 페이지");
    click("새 탭");
    dirty = false;
    click("다른 곳");
    expect(confirm).not.toHaveBeenCalled();
  });

  it("stops listening when the page goes away", () => {
    const { unmount } = render(<Page />);
    unmount();
    expect(unload()).toBe(false);
  });
});
