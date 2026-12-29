// A date's parts before they're checked.
export type DateParts = {
  day?: number | undefined;
  month?: number | undefined;
  year?: number | undefined;
};

// A date known in full, or only its year, month and year, or month and day.
export type PartialDate =
  | { day: number; month: number; year: number }
  | { day: number; month: number; year?: never }
  | { day?: never; month: number; year: number }
  | { day?: never; month?: never; year: number };

export function dateFormat(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions = {},
) {
  return new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    ...options,
  });
}

// The parts as a date, unless they're no date the calendar has.
export function dateOf({
  day,
  month,
  year,
}: DateParts): PartialDate | undefined {
  if (year !== undefined && !isWithin(year, 9999)) return undefined;
  if (month === undefined) {
    return year === undefined || day !== undefined ? undefined : { year };
  }
  if (!isWithin(month, 12)) return undefined;
  if (day === undefined)
    return year === undefined ? undefined : { month, year };
  // With no year, 29 February may be a leap year's.
  const days = utc(year ?? 2000, month + 1, 0).getUTCDate();
  if (!isWithin(day, days)) return undefined;
  return year === undefined ? { day, month } : { day, month, year };
}

// Writes a date in the locale's own way, on the Gregorian calendar.
export function formatPartialDate(
  date: PartialDate,
  {
    hasWeekday = false,
    locale,
  }: {
    // Of a whole date.
    hasWeekday?: boolean | undefined;
    locale?: string | undefined;
  } = {},
): string {
  const { day, month, year } = known(date);
  return dateFormat(locale, {
    ...(day !== undefined && { day: 'numeric' }),
    ...(month !== undefined && { month: 'long' }),
    ...(year !== undefined && { year: 'numeric' }),
    ...(hasWeekday &&
      day !== undefined &&
      year !== undefined && { weekday: 'long' }),
  }).format(utc(year ?? 2000, month ?? 1, day ?? 1));
}

// Reads what toEDTF writes, and no other EDTF.
export function fromEDTF(text: string): PartialDate | undefined {
  const [, year, month, day] =
    /^(\d{4}|XXXX)(?:-(\d{2})(?:-(\d{2}))?)?$/u.exec(text) ?? [];
  if (year === undefined) return undefined;
  return dateOf({
    day: day === undefined ? undefined : Number(day),
    month: month === undefined ? undefined : Number(month),
    year: year === 'XXXX' ? undefined : Number(year),
  });
}

// Whether a date is later than another whatever their missing parts are: 1903 is
// later than March 1902, and 1902 may not be.
export function isLater(date: PartialDate, than: PartialDate): boolean {
  for (const part of ['year', 'month', 'day'] as const) {
    const [one, other] = [date[part], than[part]];
    if (one === undefined || other === undefined) return false;
    if (one !== other) return one > other;
  }
  return false;
}

export function isWithin(value: number, most: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= most;
}

// Writes a date to store or send, in the Library of Congress's extension of ISO
// 8601: `1902`, `1902-03`, `1902-03-14`, and `XXXX-03-14` with no year.
// As text these sort by date, a year before its months, and no year last.
export function toEDTF(date: PartialDate): string {
  const { day, month, year } = known(date);
  return [
    year === undefined ? 'XXXX' : String(year).padStart(4, '0'),
    ...[month, day]
      .filter((part) => part !== undefined)
      .map((part) => String(part).padStart(2, '0')),
  ].join('-');
}

// Years below 100 would be read as 19xx by Date.UTC.
export function utc(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function known(date: PartialDate): PartialDate {
  const found = dateOf(date);
  if (found) return found;
  throw new RangeError(`No such date: ${JSON.stringify(date)}`);
}
