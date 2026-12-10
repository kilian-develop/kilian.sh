/* eslint-disable @next/next/no-html-link-for-pages -- plain anchors stand in for any link */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";
let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}));
const { NavigationProgress } = await import("./navigation-progress");

function Page() {
  return (
    <>
      <NavigationProgress />
      <a href="/posts/a">글</a>
      <a href="#toc">목차</a>
      <a href="https://elsewhere.test/">바깥</a>
      <a href="/feed.xml" target="_blank">
        새 탭
      </a>
    </>
  );
}
const bar = () => screen.getByTestId("navigation-progress");
const click = (name: string) => fireEvent.click(screen.getByText(name));

beforeEach(() => {
  vi.useFakeTimers();
  pathname = "/";
  search = "";
});
afterEach(() => vi.useRealTimers());

describe("NavigationProgress", () => {
  it("shows only when a page takes a moment, and finishes when it arrives", () => {
    const { rerender } = render(<Page />);
    expect(bar()).toHaveAttribute("data-state", "idle");
    click("글");
    expect(bar()).toHaveAttribute("data-state", "idle");
    act(() => vi.advanceTimersByTime(200));
    expect(bar()).toHaveAttribute("data-state", "loading");
    pathname = "/posts/a";
    rerender(<Page />);
    expect(bar()).toHaveAttribute("data-state", "done");
    act(() => vi.advanceTimersByTime(500));
    expect(bar()).toHaveAttribute("data-state", "idle");
  });

  it("stays hidden for a quick page", () => {
    const { rerender } = render(<Page />);
    click("글");
    pathname = "/posts/a";
    rerender(<Page />);
    act(() => vi.advanceTimersByTime(1000));
    expect(bar()).toHaveAttribute("data-state", "idle");
  });

  it("ignores links within the page, other sites, new tabs and clicks stopped on the way (leave guard)", () => {
    render(<Page />);
    click("목차");
    click("바깥");
    click("새 탭");
    const link = screen.getByText("글");
    link.addEventListener("click", (e) => e.stopPropagation(), { once: true });
    fireEvent.click(link);
    act(() => vi.advanceTimersByTime(1000));
    expect(bar()).toHaveAttribute("data-state", "idle");
  });

  it("gives up after a while if the page never changes", () => {
    render(<Page />);
    click("글");
    act(() => vi.advanceTimersByTime(200));
    expect(bar()).toHaveAttribute("data-state", "loading");
    act(() => vi.advanceTimersByTime(15000));
    expect(bar()).toHaveAttribute("data-state", "idle");
  });
});
