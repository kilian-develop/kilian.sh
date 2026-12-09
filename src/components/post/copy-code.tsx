"use client";

import type { MouseEvent } from "react";

const DONE_LABEL = "복사됨";
const RESET_MS = 2000;

/** Renders HTML and handles the "복사하기" buttons inside it via one delegated click handler. */
export function CopyCodeArea({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  function onClick(event: MouseEvent<HTMLDivElement>) {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-copy]",
    );
    const code = button?.closest("figure")?.querySelector("pre code");
    if (!button || !code || button.textContent === DONE_LABEL) return;
    void navigator.clipboard.writeText(code.textContent ?? "").then(() => {
      const label = button.textContent;
      button.textContent = DONE_LABEL;
      setTimeout(() => (button.textContent = label), RESET_MS);
    });
  }

  return (
    <div
      className={className}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
