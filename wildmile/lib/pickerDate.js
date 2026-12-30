import dayjs from "dayjs";

/**
 * Mantine 8 date pickers give strings, such as "2026-01-15" or "2026-01-15 09:05:00".
 * The app works with Date objects in the browser's time zone, as Mantine 7 gave them.
 *
 * `new Date("2026-01-15")` would be midnight UTC, which is January 14 in Chicago.
 *
 * @param value    What a picker gave: a string, a Date, or nothing. Nothing becomes null.
 * @param previous Optional date being replaced. A picked day keeps its time of day.
 */
export function pickerDate(value, previous) {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return value;

  const date = dayjs(value).toDate();
  if (previous) {
    date.setHours(
      previous.getHours(),
      previous.getMinutes(),
      previous.getSeconds(),
      previous.getMilliseconds()
    );
  }
  return date;
}

/**
 * Reads text typed into a DateInput, for its `dateParser` prop. Mantine 8's own
 * parser drops a typed time ("July 15, 2026 3:20 PM"), and Mantine 7's kept it.
 */
export function parseTypedDate(text) {
  const date = dayjs(text).toDate();
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The date, or today without one, at a time from a TimeInput, such as "09:05". */
export function dateWithTime(date, time) {
  const [hours, minutes] = time.split(":").map(Number);
  const result = date ? new Date(date) : new Date();
  result.setHours(hours, minutes, 0, 0);
  return result;
}
