import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RichEditor } from "./rich-editor";

const doc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "초기 본문" }] },
  ],
};

describe("RichEditor", () => {
  it("renders the initial document", async () => {
    render(<RichEditor value={doc} onChange={vi.fn()} />);
    expect(await screen.findByText("초기 본문")).toBeInTheDocument();
  });

  it("shows formatting controls in the toolbar", async () => {
    render(<RichEditor onChange={vi.fn()} />);
    for (const name of [
      "굵게",
      "기울임",
      "제목 2",
      "제목 3",
      "글머리 목록",
      "인용",
      "코드블록",
      "링크",
      "이미지",
      "각주",
    ]) {
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("reports JSON and HTML when formatting is applied", async () => {
    const onChange = vi.fn();
    render(<RichEditor value={doc} onChange={onChange} />);
    await screen.findByText("초기 본문");
    await userEvent.click(screen.getByRole("button", { name: "제목 2" }));
    const [json, html] = onChange.mock.calls.at(-1)!;
    expect(json.content[0].type).toBe("heading");
    expect(html).toContain("<h2>");
  });
});
