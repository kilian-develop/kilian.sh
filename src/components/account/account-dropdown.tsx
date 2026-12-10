"use client";

import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Viewer } from "./use-viewer";

/** Pages that need a login; logging out there goes home instead of staying. */
const PRIVATE_PREFIXES = ["/admin", "/preview"];

/** The signed-in reader's menu; loaded lazily by AccountMenu. */
export function AccountDropdown({
  viewer,
  pathname,
}: {
  viewer: Extract<Viewer, { status: "user" }>;
  pathname: string;
}) {
  const router = useRouter();

  const logOut = async () => {
    const { createClient } = await import("@/lib/supabase/client");
    await createClient()?.auth.signOut();
    const stay = !PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));
    // A full reload drops every server-rendered and cached view of the old session.
    window.location.assign(stay ? pathname : "/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${viewer.name} 계정 메뉴`}
        className="focus-visible:ring-ring/50 inline-flex size-7 items-center justify-center self-center rounded-full outline-none focus-visible:ring-3"
      >
        {viewer.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={viewer.avatarUrl}
            alt=""
            width={28}
            height={28}
            referrerPolicy="no-referrer"
            className="size-7 rounded-full"
          />
        ) : (
          <span
            aria-hidden
            className="bg-muted text-ink-2 inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold"
          >
            {viewer.name.slice(0, 1)}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{viewer.name}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {viewer.isAdmin && (
          <DropdownMenuItem onClick={() => router.push("/admin")}>
            관리자 화면
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logOut}>로그아웃</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
