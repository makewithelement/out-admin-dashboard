/**
 * Time-window helpers for admin aggregations.
 * Boundaries are computed in the configured IANA timezone, then emitted as UTC ISO.
 */

export function startOfDayInTimeZone(date: Date, timeZone: string): Date {
  const parts = getZonedParts(date, timeZone);
  return zonedLocalToUtc(parts.year, parts.month, parts.day, 0, 0, 0, timeZone);
}

export function addDaysUtc(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/** Inclusive start of "today" and exclusive end (= start of tomorrow) in TZ. */
export function todayRange(now: Date, timeZone: string): { start: Date; end: Date } {
  const start = startOfDayInTimeZone(now, timeZone);
  const end = addCalendarDaysInTimeZone(start, 1, timeZone);
  return { start, end };
}

/** Start of (today − 6 days) through end of today (7 calendar days). */
export function last7DaysRange(
  now: Date,
  timeZone: string,
): { start: Date; end: Date } {
  const { start: todayStart, end: todayEnd } = todayRange(now, timeZone);
  const start = addCalendarDaysInTimeZone(todayStart, -6, timeZone);
  return { start, end: todayEnd };
}

export function formatDayKey(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  const m = String(parts.month).padStart(2, "0");
  const d = String(parts.day).padStart(2, "0");
  return `${parts.year}-${m}-${d}`;
}

export function dayKeysBetween(
  start: Date,
  endExclusive: Date,
  timeZone: string,
): string[] {
  const keys: string[] = [];
  let cursor = startOfDayInTimeZone(start, timeZone);
  const end = endExclusive.getTime();
  while (cursor.getTime() < end) {
    keys.push(formatDayKey(cursor, timeZone));
    cursor = addCalendarDaysInTimeZone(cursor, 1, timeZone);
  }
  return keys;
}

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
  };
}

/**
 * Interpret a local civil datetime in `timeZone` as an absolute UTC Date.
 * Uses iterative offset resolution (handles DST transitions reasonably).
 */
function zonedLocalToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const parts = getZonedParts(utcGuess, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const offset = asUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offset);
}

function addCalendarDaysInTimeZone(
  date: Date,
  days: number,
  timeZone: string,
): Date {
  const parts = getZonedParts(date, timeZone);
  // Use midday UTC guess to avoid DST edge when shifting calendar days
  const noon = zonedLocalToUtc(
    parts.year,
    parts.month,
    parts.day,
    12,
    0,
    0,
    timeZone,
  );
  noon.setUTCDate(noon.getUTCDate() + days);
  const shifted = getZonedParts(noon, timeZone);
  return zonedLocalToUtc(shifted.year, shifted.month, shifted.day, 0, 0, 0, timeZone);
}
