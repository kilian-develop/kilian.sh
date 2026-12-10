"use client";

import { Analytics } from "@vercel/analytics/next";
import { Suspense } from "react";

type Event = { url: string };

const PRIVATE = /^\/(admin|preview|login|auth)(\/|$)/;

/** Only readers' page views count: the admin, previews and sign-in are left out. */
export function skipPrivatePages<T extends Event>(event: T): T | null {
  return PRIVATE.test(new URL(event.url).pathname) ? null : event;
}

/**
 * Vercel Web Analytics: page views without cookies. Sends nothing until it is turned on
 * in the Vercel project. Suspense: it reads the URL, which would block prerendering.
 */
export function SiteAnalytics() {
  return (
    <Suspense fallback={null}>
      <Analytics beforeSend={skipPrivatePages} />
    </Suspense>
  );
}
