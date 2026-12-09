"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/posts/render-html";

/**
 * Section links beside the post on wide screens; the section being read is marked.
 * Sits in the right margin of the centered body, so the text does not move.
 */
export function PostToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    let frame = 0;
    // The current section is the last heading that has passed the top fifth of the screen.
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.2;
      let current = headings[0]?.id ?? null;
      for (const el of headings) {
        if (el.getBoundingClientRect().top <= line) current = el.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items]);

  return (
    <aside className="absolute top-0 left-full ml-12 hidden h-full w-52 min-[1360px]:block">
      <nav
        aria-label="목차"
        className="sticky top-12 max-h-[calc(100vh-6rem)] overflow-y-auto font-sans text-[13px] leading-relaxed"
      >
        <p className="text-ink-3 mb-3 text-xs">목차</p>
        <ul className="border-rule grid gap-2 border-l">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active === item.id ? "location" : undefined}
                className={`-ml-px block border-l no-underline transition-colors ${
                  item.level === 3 ? "pl-7" : "pl-4"
                } ${
                  active === item.id
                    ? "border-foreground text-foreground"
                    : "text-ink-3 hover:text-ink-2 border-transparent"
                }`}
              >
                {item.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
