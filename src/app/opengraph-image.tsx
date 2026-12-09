import { ogCard, OG_SIZE } from "@/lib/seo/og-card";
import { SITE_INTRO, SITE_NAME } from "@/lib/site";

export const alt = SITE_NAME;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({ title: SITE_NAME, meta: SITE_INTRO });
}
