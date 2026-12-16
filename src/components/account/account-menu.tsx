"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOUCH_TARGET } from "@/lib/touch-target";
import { useViewer } from "./use-viewer";

/** Only signed-in readers see the dropdown, so its UI library loads only for them. */
const AccountDropdown = dynamic(() =>
  import("./account-dropdown").then((m) => m.AccountDropdown),
);

/** Reads the URL, so it must sit inside <Suspense> (see SiteHeader). */
export function AccountMenu() {
  const pathname = usePathname();
  const viewer = useViewer(pathname);

  if (viewer.status === "loading") return null;

  if (viewer.status === "guest") {
    const href = pathname.startsWith("/login")
      ? "/login"
      : `/login?next=${encodeURIComponent(pathname)}`;
    return (
      <Link href={href} className={TOUCH_TARGET}>
        로그인
      </Link>
    );
  }

  return <AccountDropdown viewer={viewer} pathname={pathname} />;
}
