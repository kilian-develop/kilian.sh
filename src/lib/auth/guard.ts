const ADMIN_PREFIX = "/admin";

function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_PREFIX || pathname.startsWith(`${ADMIN_PREFIX}/`);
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
