import { parseDate, parseDateTime } from '@internationalized/date';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { type DateLimits, pastedDate, toISODate } from '#/lib/pasted-date';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30) });
});

afterEach(() => {
  vi.useRealTimers();
});

function paste(
  text: string,
  { locale = 'en-US', ...limits }: { locale?: string } & DateLimits = {},
) {
  return pastedDate(text, { ...limits, locale })?.toString();
}

describe('pastedDate', () => {
  test.each([
    '3/14/2026',
    'March 14, 2026',
    '14 Mar 2026',
    '2026-03-14',
    'Saturday, March 14, 2026',
    '  3/14/2026\r\n',
  ])('reads %j', (text) => {
    expect(paste(text)).toBe('2026-03-14');
  });

  test("a date's numbers are in the locale's order", () => {
    expect(paste('3/4/2026')).toBe('2026-03-04');
    expect(paste('3/4/2026', { locale: 'en-GB' })).toBe('2026-04-03');
    expect(paste('3.4.2026', { locale: 'de-DE' })).toBe('2026-04-03');
  });

  test('a two-digit year is the nearest one within the limits', () => {
    const past = { maxValue: parseDate('2026-12-30') };
    expect(paste('3/14/30')).toBe('2030-03-14');
    expect(paste('3/14/30', past)).toBe('1930-03-14');
    expect(paste('3/4/30', { ...past, locale: 'en-GB' })).toBe('1930-04-03');
    expect(paste('3/14/85')).toBe('1985-03-14');
    expect(paste('3/14/85', { minValue: parseDate('2026-12-30') })).toBe(
      '2085-03-14',
    );
    expect(paste('12/30/26', past)).toBe('2026-12-30');
    expect(paste('3/14/26', { minValue: parseDate('2026-12-30') })).toBe(
      '2126-03-14',
    );
    expect(paste('3/14/30', { maxValue: parseDate('9999-12-31') })).toBe(
      '2030-03-14',
    );
  });

  test("another calendar's year is no year of ours, whatever the limits", () => {
    const limits = {
      maxValue: parseDate('9999-12-31'),
      minValue: parseDate('0001-01-01'),
    };
    expect(paste('14/3/2569', { ...limits, locale: 'th-TH' })).toBeUndefined();
    expect(paste('1403/3/14', { ...limits, locale: 'fa-IR' })).toBeUndefined();
  });

  test('a date outside the limits is still read', () => {
    const limits = { minValue: parseDate('2026-06-01') };
    expect(paste('3/14/2026', limits)).toBe('2026-03-14');
  });

  test('a time comes with an ISO date', () => {
    expect(paste('2026-03-14T09:05')).toBe('2026-03-14T09:05:00');
  });

  test.each([
    '',
    'hello',
    'March 2026',
    'March 14',
    '2/30/2026',
    'Monday, March 14, 2026',
    '2026-02-30',
    '0000-03-14',
    'March 3 to March 10, 2026',
  ])('leaves %j', (text) => {
    expect(paste(text)).toBeUndefined();
  });
});

test('a copy holds only the time its field shows', () => {
  const value = parseDateTime('2026-03-14T09:05:37.5');
  expect(
    ['day', 'hour', 'minute', 'second'].map((unit) => toISODate(value, unit)),
  ).toEqual([
    '2026-03-14',
    '2026-03-14T09:00:00',
    '2026-03-14T09:05:00',
    '2026-03-14T09:05:37',
  ]);
});
