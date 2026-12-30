import { describe, expect, test } from 'vitest';

import {
  formatPartialDate,
  fromEDTF,
  isLater,
  toEDTF,
} from '#/lib/partial-date';

const whole = { day: 14, month: 3, year: 1902 };

describe('formatPartialDate', () => {
  test.each([
    ['en-US', whole, 'March 14, 1902'],
    ['en-US', { month: 3, year: 1902 }, 'March 1902'],
    ['en-US', { year: 1902 }, '1902'],
    ['en-US', { day: 5, month: 1 }, 'January 5'],
    ['en-US', { day: 29, month: 2 }, 'February 29'],
    ['en-US', { year: 87 }, '87'],
    ['de-DE', whole, '14. März 1902'],
    ['pl-PL', { month: 3, year: 1902 }, 'marzec 1902'],
    ['th-TH', { year: 1902 }, '1902'],
  ])('%s %o', (locale, date, text) => {
    expect(formatPartialDate(date, { locale })).toBe(text);
  });
});

test('a weekday is written with a whole date only', () => {
  const options = { hasWeekday: true, locale: 'en-US' };
  expect(formatPartialDate(whole, options)).toBe('Friday, March 14, 1902');
  expect(formatPartialDate({ day: 14, month: 3 }, options)).toBe('March 14');
});

test.each([
  [{ year: 1903 }, { month: 3, year: 1902 }, true],
  [{ month: 4, year: 1902 }, whole, true],
  [{ ...whole, day: 15 }, whole, true],
  [whole, whole, false],
  [{ month: 3, year: 1902 }, whole, false],
  [{ year: 1902 }, whole, false],
  [{ month: 12, year: 1901 }, whole, false],
  [{ day: 31, month: 12 }, whole, false],
])('%o is surely later than %o: %s', (date, than, isSure) => {
  expect(isLater(date, than)).toBe(isSure);
});

test.each([
  { day: 31, month: 2, year: 1902 },
  { month: 13, year: 1902 },
  { year: 12_345 },
  { year: -44 },
  { year: NaN },
])('%o is no date to write', (date) => {
  expect(() => toEDTF(date)).toThrow(RangeError);
  expect(() => formatPartialDate(date)).toThrow(RangeError);
});

test.each([
  ['1902', { year: 1902 }],
  ['0987', { year: 987 }],
  ['1902-03', { month: 3, year: 1902 }],
  ['1902-03-14', whole],
  ['XXXX-03-14', { day: 14, month: 3 }],
])('%s is EDTF for %o, both ways', (text, date) => {
  expect(toEDTF(date)).toBe(text);
  expect(fromEDTF(text)).toEqual(date);
});

test.each([
  ['XXXX'],
  ['0000'],
  ['XXXX-03'],
  ['1902-13'],
  ['1902-02-30'],
  ['1902~'],
  ['1902/1903'],
])('%s is EDTF we never write', (text) => {
  expect(fromEDTF(text)).toBeUndefined();
});
