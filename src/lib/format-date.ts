const formatter = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Seoul",
});

/** Korean long date in Seoul time, so server and client render the same string. */
export function formatDate(iso: string): string {
  return formatter.format(new Date(iso));
}

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Seoul",
});

function seoulParts(iso: string): { year: string; month: string; day: string } {
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return { year: parts.year, month: parts.month, day: parts.day };
}

/** "2025.12.03" in Seoul time, for compact post lists. */
export function formatDotDate(iso: string): string {
  const { year, month, day } = seoulParts(iso);
  return `${year}.${month}.${day}`;
}

/** Calendar year in Seoul time. */
export function yearOf(iso: string): number {
  return Number(seoulParts(iso).year);
}
