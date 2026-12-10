export const SITE_NAME = "kilian.sh";

/** Absolute site origin without a trailing slash; NEXT_PUBLIC_SITE_URL overrides the default. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://kilian.sh"
).replace(/\/+$/, "");

/** Home page intro line. Placeholder copy: change it freely. */
export const SITE_INTRO =
  "도메인에서 출발해 시스템을 고민하는 백엔드 개발자의 기록입니다.";

/** Slug reserved for the About page: excluded from every post list. */
export const ABOUT_SLUG = "about";
