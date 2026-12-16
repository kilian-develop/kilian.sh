"use client";

import { useCallback, useState, type MouseEvent } from "react";
import { ImageViewer, type ViewedImage } from "./image-viewer";

const DONE_LABEL = "복사됨";
const RESET_MS = 2000;

/**
 * Renders HTML and handles clicks inside it via one delegated handler:
 * "복사하기" buttons copy their code block, and images open full screen.
 */
export function CopyCodeArea({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const [image, setImage] = useState<ViewedImage | null>(null);
  const close = useCallback(() => setImage(null), []);

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLImageElement && !target.closest("a")) {
      setImage({
        src: target.currentSrc || target.src,
        alt: target.alt,
        naturalWidth: target.naturalWidth,
      });
      return;
    }
    const button = target.closest<HTMLButtonElement>("button[data-copy]");
    const code = button?.closest("figure")?.querySelector("pre code");
    if (!button || !code || button.textContent === DONE_LABEL) return;
    void navigator.clipboard.writeText(code.textContent ?? "").then(() => {
      const label = button.textContent;
      button.textContent = DONE_LABEL;
      setTimeout(() => (button.textContent = label), RESET_MS);
    });
  }

  return (
    <>
      <div
        className={className}
        onClick={onClick}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {image && <ImageViewer image={image} onClose={close} />}
    </>
  );
}
