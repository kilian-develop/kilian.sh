import Link from "next/link";
import { cn } from "@/lib/utils";
import { topicHref, type TagCount } from "@/lib/posts/tags";

type Tab = { label: string; count: number; href: string; current: boolean };

/** "전체 N" followed by each tag with its post count, most used first. */
export function TopicTabs({
  total,
  tags,
  activeTag,
}: {
  total: number;
  tags: TagCount[];
  activeTag: string | null;
}) {
  const tabs: Tab[] = [
    { label: "전체", count: total, href: "/", current: activeTag === null },
    ...tags.map(({ tag, count }) => ({
      label: tag,
      count,
      href: topicHref(tag),
      current: tag === activeTag,
    })),
  ];

  return (
    <nav
      aria-label="주제"
      className="border-rule mb-7 flex flex-wrap gap-x-[22px] gap-y-1 border-b pb-2.5 font-sans text-sm"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={cn(
            "inline-flex min-h-8 items-center gap-1 border-b-2 border-transparent no-underline",
            tab.current
              ? "border-foreground text-foreground font-medium"
              : "text-ink-2",
          )}
        >
          {tab.label}{" "}
          <span className="text-ink-3 font-mono text-xs">{tab.count}</span>
        </Link>
      ))}
    </nav>
  );
}
