import { ViewTransition } from "react";

/**
 * A template mounts anew on every route change, so the old page exits and the new one
 * enters as a pair: a short crossfade. Changes within a page (search typing, a new
 * comment) are updates, which stay instant (default "none").
 */
export default function BlogTemplate({ children }: LayoutProps<"/">) {
  return (
    <ViewTransition enter="auto" exit="auto" default="none">
      {children}
    </ViewTransition>
  );
}
