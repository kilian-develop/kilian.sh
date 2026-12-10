"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

/** Most pages are prefetched and arrive at once; the bar only shows when one takes a moment. */
const SHOW_AFTER = 150;
const GIVE_UP_AFTER = 10_000;
const FADE_OUT = 400;

type State = "idle" | "loading" | "done";

/**
 * A thin bar at the top of the window while a click on a link to another page of the
 * site waits for that page. Reads the URL, so it sits in its own <Suspense>.
 */
export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}

function Bar() {
  const route = `${usePathname()}?${useSearchParams()}`;
  const [state, setState] = useState<State>("idle");
  const [shownFor, setShownFor] = useState(route);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // The page arrived: finish the bar if it was showing (adjusting state during render).
  if (route !== shownFor) {
    setShownFor(route);
    if (state === "loading") setState("done");
  }

  // A new page: the click's timers are moot.
  useEffect(() => clear(), [route]);

  useEffect(() => {
    if (state !== "done") return;
    const fade = window.setTimeout(() => setState("idle"), FADE_OUT);
    return () => window.clearTimeout(fade);
  }, [state]);

  useEffect(() => {
    // On window, after React's handlers: a click the leave guard stopped never gets here.
    function onClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      const to = new URL(link.href, window.location.href);
      const here = window.location;
      if (to.origin !== here.origin) return;
      if (to.pathname === here.pathname && to.search === here.search) return;

      clear();
      timers.current.push(
        window.setTimeout(() => setState("loading"), SHOW_AFTER),
        window.setTimeout(() => setState("idle"), GIVE_UP_AFTER),
      );
    }
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("click", onClick);
      clear();
    };
  }, []);

  return (
    <div
      aria-hidden
      data-testid="navigation-progress"
      data-state={state}
      className="navigation-progress"
    />
  );
}
