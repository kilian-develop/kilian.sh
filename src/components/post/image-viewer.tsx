"use client";

import { XIcon } from "lucide-react";
import { useEffect, useRef } from "react";

export type ViewedImage = { src: string; alt: string; naturalWidth: number };

/**
 * Shows one post image over the page at a readable size. Diagrams shrink to well under
 * half their size on a phone, so here they keep their natural width (up to 720px or the
 * screen, whichever is larger) and the overlay scrolls; pinch zoom still works.
 */
export function ImageViewer({
  image,
  onClose,
}: {
  image: ViewedImage;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const width = image.naturalWidth
    ? `min(${image.naturalWidth}px, max(100vw - 32px, 720px))`
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || "이미지"}
      className="image-viewer fixed inset-0 z-50 overflow-auto bg-black/85"
      onClick={(event) => {
        const t = event.target;
        if (t === event.currentTarget || t === event.currentTarget.firstChild)
          onClose();
      }}
    >
      <div className="flex min-h-full min-w-fit items-center justify-center p-4">
        {/* A post image of any origin and size: next/image would need its dimensions and domain up front. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.src}
          alt={image.alt}
          style={{ width, maxWidth: "none" }}
          className="h-auto rounded-sm bg-white"
        />
      </div>
      <button
        ref={closeRef}
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="fixed top-3 right-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white"
      >
        <XIcon className="size-5" />
      </button>
    </div>
  );
}
