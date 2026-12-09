import type { ReactNode } from "react";

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-ink-3 py-6 text-base">{children}</p>;
}
