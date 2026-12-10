import { ogCard, OG_SIZE } from "@/lib/seo/og-card";
import { SITE_NAME } from "@/lib/site";
import { getSiteIntro } from "@/lib/site-settings";

export const alt = SITE_NAME;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return ogCard({ title: SITE_NAME, meta: await getSiteIntro() });
}
