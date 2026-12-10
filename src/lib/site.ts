export const SITE_NAME = "kilian.sh";

/** Absolute site origin without a trailing slash; NEXT_PUBLIC_SITE_URL overrides the default. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://kilian.sh"
).replace(/\/+$/, "");

/** Slug reserved for the About page: excluded from every post list. */
export const ABOUT_SLUG = "about";
