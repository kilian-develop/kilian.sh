import { beforeEach, describe, expect, it } from "vitest";
import { useUiStore } from "./ui-store";

describe("useUiStore", () => {
  beforeEach(() => {
    useUiStore.setState({ isSidebarOpen: false });
  });

  it("starts with the sidebar closed", () => {
    expect(useUiStore.getState().isSidebarOpen).toBe(false);
  });

  it("toggleSidebar opens a closed sidebar", () => {
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().isSidebarOpen).toBe(true);
  });
});
