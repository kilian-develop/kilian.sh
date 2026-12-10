import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";
import { getSiteIntro } from "@/lib/site-settings";

export const SITE_OG_IMAGE = "/opengraph-image";

export function postOgImagePath(slug: string): string {
  return `/og/posts/${encodeURIComponent(slug)}`;
}

export const RSS_ALTERNATE = { "application/rss+xml": "/feed.xml" } as const;

export const SITE_OPEN_GRAPH = {
  siteName: SITE_NAME,
  locale: "ko_KR",
  type: "website",
} as const;

/**
 * Metadata for a public page. Child segments replace `alternates` and `openGraph`
 * wholesale, so every page repeats the RSS link and the site-wide Open Graph values.
 * Images are set explicitly: a page-level openGraph drops file-based images.
 * `path` is the encoded, site-relative path (metadataBase makes it absolute).
 */
export async function pageMetadata(
  path: string,
  {
    title,
    description,
    openGraph,
  }: {
    title?: string;
    description?: string;
    openGraph?: NonNullable<Metadata["openGraph"]>;
  } = {},
): Promise<Metadata> {
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path, types: RSS_ALTERNATE },
    openGraph: {
      ...SITE_OPEN_GRAPH,
      url: path,
      title: title ?? SITE_NAME,
      description: description ?? (await getSiteIntro()),
      images: [SITE_OG_IMAGE],
      ...openGraph,
    },
  };
}
