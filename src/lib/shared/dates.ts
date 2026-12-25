const formatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});
export const when = (date: Date | string) => formatter.format(new Date(date));
export const jstInput = (date: Date) =>
  new Date(date.getTime() + 9 * 3600000).toISOString().slice(0, 16);
