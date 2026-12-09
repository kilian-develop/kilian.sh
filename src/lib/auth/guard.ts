const ADMIN_PREFIX = "/admin";
/** Paths that need a logged-in visitor; the pages themselves still check the admin role. */
const GUARDED_PREFIXES = [ADMIN_PREFIX, "/preview"];

function isAdminPath(pathname: string): boolean {
  return GUARDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Where to send the visitor, or null to let the request through. */
export function resolveAdminRedirect(
  pathname: string,
  isLoggedIn: boolean,
): string | null {
  if (!isAdminPath(pathname) || isLoggedIn) return null;
  return `/login?next=${encodeURIComponent(pathname)}`;
}

/** Only allows same-origin relative paths, to prevent open redirects after login. */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return ADMIN_PREFIX;
  // Parse the way a browser would: it strips tabs/newlines and treats "\\" like "/",
  // so "/\t/evil.com" or "/\\evil.com" resolve to another origin and are rejected.
  const base = "http://same-origin.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return ADMIN_PREFIX;
  }
  if (url.origin !== base) return ADMIN_PREFIX;
  return `${url.pathname}${url.search}${url.hash}`;
}
