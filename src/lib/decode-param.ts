/** Decodes a route param, tolerating values Next.js already decoded (e.g. a literal "%"). */
export function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
