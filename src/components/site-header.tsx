import Link from "next/link";
import { Suspense } from "react";
import { AccountMenu } from "@/components/account/account-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE_NAME } from "@/lib/site";
import { TOUCH_TARGET } from "@/lib/touch-target";

const NAV = [
  { href: "/archive", label: "글 목록" },
  { href: "/search", label: "검색" },
  { href: "/about", label: "소개" },
];

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[824px] flex-wrap items-baseline gap-x-6 gap-y-2 px-6 pt-12 sm:px-8">
      <Link href="/" className="text-xl font-bold no-underline">
        {SITE_NAME}
      </Link>
      <nav className="ml-auto flex items-center gap-5 text-base">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className={TOUCH_TARGET}>
            {item.label}
          </Link>
        ))}
        <ThemeToggle />
        {/* Reads the URL: outside Suspense it would block prerendering of every dynamic page. */}
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </nav>
    </header>
  );
}
