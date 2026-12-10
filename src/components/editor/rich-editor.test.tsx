import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fireEvent } from "@testing-library/react";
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
      "이미지 주소",
      "이미지 설명",
      "각주",
    ]) {
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("reports plain objects, which a server action can receive as data", async () => {
    // ProseMirror builds attrs with Object.create(null); React sends such objects to a
    // server action as opaque references, so the server could not read attrs.src.
    const onChange = vi.fn();
    const withAttrs = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "제목" }],
        },
        { type: "image", attrs: { src: "https://x.test/a.png" } },
      ],
    };
    render(<RichEditor value={withAttrs} onChange={onChange} />);
    await screen.findByText("제목");
    const json = onChange.mock.lastCall![0];
    const nonPlain: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (value && typeof value === "object") {
        const proto = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== Array.prototype)
          nonPlain.push(path);
        for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
      }
    };
    walk(json, "doc");
    expect(nonPlain).toEqual([]);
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

  describe("image upload", () => {
    const png = () =>
      new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], "shot.png", {
        type: "image/png",
      });
    const images = (onChange: ReturnType<typeof vi.fn>) =>
      JSON.stringify(onChange.mock.lastCall![0]).match(/"src":"[^"]+"/g);

    it("asks for a description after the upload and stores it as alt", async () => {
      const prompt = vi.spyOn(window, "prompt").mockReturnValue("  구조도  ");
      const onChange = vi.fn();
      const uploadImage = vi.fn(async () => ({
        ok: true as const,
        url: "https://cdn.test/d.png",
      }));
      render(
        <RichEditor
          value={doc}
          onChange={onChange}
          uploadImage={uploadImage}
        />,
      );
      await screen.findByText("초기 본문");
      await userEvent.upload(screen.getByLabelText("이미지 파일"), png());
      await vi.waitFor(() =>
        expect(JSON.stringify(onChange.mock.lastCall![0])).toContain(
          '"alt":"구조도"',
        ),
      );
      expect(prompt).toHaveBeenCalledWith(
        "이미지 설명 (shot.png, 비워 둬도 됩니다)",
        "",
      );
      prompt.mockRestore();
    });

    it("uploads a picked file and inserts the returned URL", async () => {
      const onChange = vi.fn();
      const uploadImage = vi.fn(async () => ({
        ok: true as const,
        url: "https://cdn.test/shot.png",
      }));
      render(
        <RichEditor
          value={doc}
          onChange={onChange}
          uploadImage={uploadImage}
        />,
      );
      await screen.findByText("초기 본문");
      await userEvent.upload(screen.getByLabelText("이미지 파일"), png());
      expect(uploadImage).toHaveBeenCalledWith(expect.any(File));
      await vi.waitFor(() =>
        expect(images(onChange)).toEqual(['"src":"https://cdn.test/shot.png"']),
      );
    });

    it("uploads an image pasted into the body", async () => {
      const onChange = vi.fn();
      const uploadImage = vi.fn(async () => ({
        ok: true as const,
        url: "https://cdn.test/p.png",
      }));
      render(
        <RichEditor
          value={doc}
          onChange={onChange}
          uploadImage={uploadImage}
        />,
      );
      const body = await screen.findByText("초기 본문");
      fireEvent.paste(body, {
        clipboardData: {
          files: [png()],
          items: [],
          types: ["Files"],
          getData: () => "",
        },
      });
      await vi.waitFor(() =>
        expect(images(onChange)).toEqual(['"src":"https://cdn.test/p.png"']),
      );
    });

    it("shows the upload error and inserts nothing", async () => {
      const onChange = vi.fn();
      const uploadImage = vi.fn(async () => ({
        ok: false as const,
        error: "png, jpg, gif, webp 이미지만 올릴 수 있습니다",
      }));
      const onError = vi.fn();
      render(
        <RichEditor
          value={doc}
          onChange={onChange}
          uploadImage={uploadImage}
          onError={onError}
        />,
      );
      await screen.findByText("초기 본문");
      await userEvent.upload(screen.getByLabelText("이미지 파일"), png());
      await vi.waitFor(() =>
        expect(onError).toHaveBeenCalledWith(
          "png, jpg, gif, webp 이미지만 올릴 수 있습니다",
        ),
      );
      expect(images(onChange)).toBeNull();
    });
  });
});
