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
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\")
  ) {
    return ADMIN_PREFIX;
  }
  return next;
}
