import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

/** Feeds, sitemaps, OG images and token-authenticated APIs never read the session cookie. */
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|feed\\.xml|sitemap\\.xml|robots\\.txt|opengraph-image|og/|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
