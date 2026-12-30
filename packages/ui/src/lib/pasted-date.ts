import {
  type CalendarDate,
  type CalendarDateTime,
  type DateValue,
  getLocalTimeZone,
  GregorianCalendar,
  parseDate,
  parseDateTime,
  toCalendar,
  toCalendarDate,
  toCalendarDateTime,
  today,
} from '@internationalized/date';

import { toEDTF } from '#/lib/partial-date';
import { type DateReading, readDate } from '#/lib/read-date';

export type DateLimits = {
  maxValue?: DateValue | null | undefined;
  minValue?: DateValue | null | undefined;
};

export type PastedDate = CalendarDate | CalendarDateTime;

// Reads what toISODate writes, and the same from elsewhere.
export function fromISODate(text: string): PastedDate | undefined {
  if (!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+)?$/u.test(text)) return undefined;
  try {
    const date = text.includes('T') ? parseDateTime(text) : parseDate(text);
    // The year 0000 is read as 0001.
    return text.startsWith(date.toString().slice(0, 10)) ? date : undefined;
  } catch {
    return undefined;
  }
}

// A whole date in any usual form. Where two fit, the order the locale writes
// them in wins, then a year within the field's limits, then the nearest one.
export function pastedDate(
  text: string,
  { locale, maxValue, minValue }: { locale: string } & DateLimits,
): PastedDate | undefined {
  const iso = fromISODate(text.trim());
  if (iso) return iso;
  const now = today(getLocalTimeZone());
  // readDate offers a two-digit year in the hundred years up to one, and in the
  // hundred before. It refuses other calendars' years by that one too, so today's
  // reading settles whether the text is a date.
  const datesUpTo = (latestYear: number) =>
    wholeDates(readDate(text, { latestYear, locale }));
  const [first, ...rest] = datesUpTo(now.year + 50);
  if (!first) return undefined;
  const others = [
    ...rest,
    ...(minValue ? datesUpTo(yearOf(minValue) + 100) : []),
    ...(maxValue ? datesUpTo(yearOf(maxValue)) : []),
  ];
  const years = [
    first,
    ...others.filter(
      ({ day, month }) => day === first.day && month === first.month,
    ),
  ].toSorted(
    (one, other) => Math.abs(one.compare(now)) - Math.abs(other.compare(now)),
  );
  return (
    years.find(
      (date) =>
        (!minValue || date.compare(toCalendarDate(minValue)) >= 0) &&
        (!maxValue || date.compare(toCalendarDate(maxValue)) <= 0),
    ) ?? years[0]
  );
}

// A field's value as far as it shows it, so no hidden time goes along.
export function toISODate(value: DateValue, granularity: string): string {
  if (granularity === 'day' || !('hour' in value)) {
    return toCalendarDate(value).toString();
  }
  return toCalendarDateTime(value)
    .set({
      millisecond: 0,
      ...(granularity === 'hour' && { minute: 0 }),
      ...(granularity !== 'second' && { second: 0 }),
    })
    .toString();
}

function wholeDates(reading: DateReading): CalendarDate[] {
  const dates = reading.status === 'read' ? [reading.date] : [];
  return (reading.status === 'choice' ? reading.dates : dates)
    .filter(({ day, year }) => day !== undefined && year !== undefined)
    .map((date) => parseDate(toEDTF(date)));
}

function yearOf(value: DateValue) {
  return toCalendar(value, new GregorianCalendar()).year;
}
