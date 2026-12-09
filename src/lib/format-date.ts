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
