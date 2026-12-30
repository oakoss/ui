import { describe, expect, test, vi } from 'vitest';

import { formatPartialDate, toEDTF } from '#/lib/partial-date';
import {
  type DateReading,
  readDate,
  type ReadDateOptions,
} from '#/lib/read-date';

// What a word processor puts in for a hyphen that shouldn't break.
const unbrokenHyphen = '\u{2011}';

const whole = { day: 14, month: 3, year: 1902 };

// The dates a text can mean, or why there's none.
function read(text: string, options: ReadDateOptions = {}) {
  return shown(
    readDate(text, { latestYear: 2026, locale: 'en-US', ...options }),
  );
}

function shown(reading: DateReading): string {
  if (reading.status === 'read') return toEDTF(reading.date);
  return reading.status === 'choice'
    ? reading.dates.map((date) => toEDTF(date)).join(' or ')
    : reading.status;
}

describe('readDate in English', () => {
  test.each([
    // A year alone.
    ['1902', '1902'],
    [' 1902. ', '1902'],
    // A month and a year.
    ['March 1902', '1902-03'],
    ['Mar 1902', '1902-03'],
    ['mar. 1902', '1902-03'],
    ['MARCH, 1902', '1902-03'],
    ['1902 March', '1902-03'],
    ['Sept 1902', '1902-09'],
    ['March of 1902', '1902-03'],
    ['3/1902', '1902-03'],
    ['03-1902', '1902-03'],
    ['1902-03', '1902-03'],
    // A month and a day.
    ['January 5', 'XXXX-01-05'],
    ['January 12', 'XXXX-01-12'],
    ['02 January', 'XXXX-01-02'],
    ['5 January', 'XXXX-01-05'],
    ['5th of January', 'XXXX-01-05'],
    ['Feb 29', 'XXXX-02-29'],
    ['March 31', 'XXXX-03-31'],
    ['3/31', 'XXXX-03-31'],
    ['March the 14', 'XXXX-03-14'],
    ['Mar 02nd', 'XXXX-03-02'],
    ['3/14', 'XXXX-03-14'],
    ['14/3', 'XXXX-03-14'],
    // A whole date.
    ['14 Mar 1902', '1902-03-14'],
    ['14 MAR 1902', '1902-03-14'],
    ['March 14, 1902', '1902-03-14'],
    ['March 14th, 1902', '1902-03-14'],
    ['1st March 1902', '1902-03-01'],
    ['March 2nd, 1902', '1902-03-02'],
    ['3rd March 1902', '1902-03-03'],
    ['on Friday, March 14, 1902', '1902-03-14'],
    ['14 3 1902', '1902-03-14'],
    ['the 14th of March, 1902', '1902-03-14'],
    ['14-Mar-1902', '1902-03-14'],
    ['Mar-14-1902', '1902-03-14'],
    ['14-Mar', 'XXXX-03-14'],
    ['14 March 0085', '0085-03-14'],
    ['14Mar1902', '1902-03-14'],
    ['1902 Mar 14', '1902-03-14'],
    ['1902-03-14', '1902-03-14'],
    ['1902/3/14', '1902-03-14'],
    ['3/14/1902', '1902-03-14'],
    ['14/3/1902', '1902-03-14'],
    ['14.3.1902', '1902-03-14'],
    ['14 / 3 / 1902', '1902-03-14'],
    ['14 - 3 - 1902', '1902-03-14'],
    ['3 / 1902', '1902-03'],
    ['March 14 , 1902', '1902-03-14'],
    ['March 14 - 1902', '1902-03-14'],
    ['March the 14th, 1902', '1902-03-14'],
    ['on 14 March 1902', '1902-03-14'],
    [['14', '03', '1902'].join(unbrokenHyphen), '1902-03-14'],
    ['3/3/1902', '1902-03-03'],
    ['3/4th/1902', '1902-03-04'],
    // With its weekday, which can settle the order of the numbers.
    ['Friday, March 14, 1902', '1902-03-14'],
    ['Fri 14 Mar 1902', '1902-03-14'],
    ['Friday the 14th of March, 1902', '1902-03-14'],
    ['March 14, 1902 (Fri.)', '1902-03-14'],
    ['Thurs 3/4/1902', '1902-04-03'],
    ['Friday, March 14', 'XXXX-03-14'],
    ['Sat, Mar 02', 'XXXX-03-02'],
    ['29 Feb 1904', '1904-02-29'],
  ])('%s is %s', (text, date) => {
    expect(read(text)).toBe(date);
  });

  test.each([
    ['3/4/1902', '1902-03-04 or 1902-04-03'],
    ['3.4.1902', '1902-03-04 or 1902-04-03'],
    ['3/4', 'XXXX-03-04 or XXXX-04-03'],
    ["14 Mar '02", '2002-03-14 or 1902-03-14'],
    ['14 Mar 87', '1987-03-14 or 1887-03-14'],
    ['March ’87', '1987-03 or 1887-03'],
    ['March 87', '1987-03 or 1887-03'],
    ['3/87', '1987-03 or 1887-03'],
    // A spreadsheet writes March 2014 this way.
    ['Mar-14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ['Mar 02', 'XXXX-03-02 or 2002-03 or 1902-03'],
    ['Mar/14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ['March of 14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ["Mar'14", '2014-03 or 1914-03'],
    ['3/14/87', '1987-03-14 or 1887-03-14'],
    ['3/14/26', '2026-03-14 or 1926-03-14'],
    ['March 14, 87', '1987-03-14 or 1887-03-14'],
    ['Mar-14-87', '1987-03-14 or 1887-03-14'],
    ['3/4/87', '1987-03-04 or 1987-04-03 or 1887-03-04 or 1887-04-03'],
  ])('%s asks: %s', (text, dates) => {
    expect(read(text)).toBe(dates);
  });

  test.each([
    ['31 April 1902'],
    ['Feb 30'],
    ['29 Feb 1902'],
    ['2/30/1902'],
    ['1902-02-30'],
  ])('%s has no such day', (text) => {
    expect(read(text)).toBe('no-such-day');
  });

  test('a weekday the date never fell on is pointed out', () => {
    const options = { latestYear: 2026, locale: 'en-US' };
    expect(readDate('Monday, March 14, 1902', options)).toEqual({
      dates: [whole],
      status: 'other-weekday',
    });
    expect(readDate('Monday 3/4/1902', options)).toEqual({
      dates: [
        { day: 4, month: 3, year: 1902 },
        { day: 3, month: 4, year: 1902 },
      ],
      status: 'other-weekday',
    });
  });

  // Each means something a single date would lose, or could be more than one
  // thing, so it's the app's to read or keep as text.
  test.each([
    ['abt 1850'],
    ['c1850'],
    ['c. 1850'],
    ['1850?'],
    ['1850s'],
    ['before 1900'],
    ['bef. 1900'],
    ['between 1880 and 1885'],
    ['1880-1885'],
    ['1880–1885'],
    ['1880-85'],
    ['1902–03'],
    ['1631/2'],
    ['1711/12'],
    ['19 March 1631/2'],
    ['14-15 March 1902'],
    ['Mar-Apr 1902'],
    ['Easter 1874'],
    ['5th'],
    ['5'],
    ['87'],
    ['March'],
    ['March 190'],
    ['March 01902'],
    ['1902nd'],
    ['1910-12th'],
    ["1910-'12"],
    ["1902-'02"],
    ["'11-'12"],
    ["1902 March '14"],
    ["5/'02/02"],
    ['10-11/1902'],
    ['3/4/1902/5'],
    ['March 1902, 14'],
    ['87/3/14'],
    ['02-Mar-1902-14'],
    ['th 14 March'],
    ['3 of 14 of 1902'],
    ['19020314'],
    ['1902-1903'],
    ['13/13/1902'],
    ['13/1902'],
    ['3 14'],
    ['-1902'],
    ['1902 BC'],
    ['14 14 March 1902'],
    ['1902 March 1902'],
    ['32 March 1902'],
    ['0/3/1902'],
    // Two years by two calendars, or a run of years or days.
    ['Feb 1711/12'],
    ['March 1902/03'],
    ['May 1914-18'],
    ['March 1914 - 18'],
    ['March 14-15'],
    ['10-12 March'],
    ['14 15 March'],
    ['1910 - 12'],
    ['1910 -12'],
    ['1910, 12'],
    ['1910,11'],
    // A footnote's mark isn't a digit.
    ['March 1²'],
    ['March 3¹, 1902'],
    ['0000'],
    ['1902'.padEnd(200, '.')],
    ['next week'],
    ['Friday'],
    ['Friday 1902'],
    ['Friday 14'],
    ['Friday, March 1902'],
    ['Friday Saturday March 14, 1902'],
    ['14 Friday March 1902'],
    ['14 March (1902)'],
    ['1902 (March)'],
    ['unknown'],
  ])('%s is left to the app', (text) => {
    expect(read(text)).toBe('unreadable');
  });

  test.each([[''], ['\t']])('"%s" is empty', (text) => {
    expect(read(text)).toBe('empty');
  });

  test("an app's own month words are read", () => {
    expect(read('Mch 5 1887')).toBe('unreadable');
    expect(read('Mch 5 1887', { months: { Mch: 3 } })).toBe('1887-03-05');
    expect(read('Mch 5 1887', { months: { mch: 1.5 } })).toBe('unreadable');
  });
});

describe('readDate in other languages', () => {
  test.each([
    ['en-GB', '3/4/1902', '1902-04-03 or 1902-03-04'],
    ['en-GB', '3.4.1902', '1902-04-03'],
    ['de-DE', '14. März 1902', '1902-03-14'],
    ['de-DE', '14. Marz 1902', '1902-03-14'],
    ['de-DE', '3.4.1902', '1902-04-03'],
    ['de-DE', 'Dez. 1902', '1902-12'],
    ['fr-FR', '1er août 1902', '1902-08-01'],
    ['fr-FR', 'AOUT 1902', '1902-08'],
    ['fr-FR', 'jui 1902', 'unreadable'],
    ['es-ES', '14 de marzo de 1902', '1902-03-14'],
    ['pt-BR', '1º de março de 1902', '1902-03-01'],
    ['ca-ES', '14 d’abril del 1902', '1902-04-14'],
    ['ca-ES', "14 d'abril 1902", '1902-04-14'],
    ['pl-PL', '14 marca 1902', '1902-03-14'],
    ['pl-PL', 'marzec 1902', '1902-03'],
    ['ru-RU', '14 марта 1902 г.', '1902-03-14'],
    ['cs-CZ', '3. 4. 1902', '1902-04-03'],
    ['cs-CZ', '14. čvn 1902', '1902-06-14'],
    ['en-GB', '1902-03-04', '1902-03-04'],
    ['sv-SE', "14-11-'02", '2002-11-14 or 1902-11-14'],
    ['pl-PL', 'w piątek 14 marca 1902', '1902-03-14'],
    ['en-GB', '02-Mar-14', '2014-03-02 or 1914-03-02'],
    ['fr-FR', 'fév 1902', '1902-02'],
    ['fr-FR', 'mars le 14', 'XXXX-03-14'],
    ['fr-FR', '2eme mars 1902', '1902-03-02'],
    ['nl-NL', '2e maart 1902', '1902-03-02'],
    ['es-ES', 'mar 1902', '1902-03'],
    ['es-ES', 'des 1902', 'unreadable'],
    ['it-IT', 'marzo 14 e 15', 'unreadable'],
    ['de-DE', 'the 14th of March, 1902', '1902-03-14'],
    ['de-DE', 'ja 1902', 'unreadable'],
    ['tr-TR', 'ARALIK 1902', '1902-12'],
    ['bn-BD', '১৪ আগ, ১৯০২', '1902-08-14'],
    ['ar-EG', 'الجمعة، ١٤ مارس ١٩٠٢', '1902-03-14'],
    ['ja-JP', '1902年3月14日', '1902-03-14'],
    ['ja-JP', '1902年3月', '1902-03'],
    ['ja-JP', '1902年', '1902'],
    ['ja-JP', '3月14日', 'XXXX-03-14'],
    ['ja-JP', '１９０２年３月', '1902-03'],
    ['zh-CN', '1902年3月14日', '1902-03-14'],
    ['ko-KR', '1902년 3월 14일', '1902-03-14'],
    ['ar-EG', '١٤ مارس ١٩٠٢', '1902-03-14'],
    ['fa-IR', '۱۹۰۲', '1902'],
    ['th-TH', '14 มีนาคม 1902', '1902-03-14'],
    // A record in English, read by someone with another language.
    ['pl-PL', '14 March 1902', '1902-03-14'],
    // The locale's own short date, with the year first.
    ['ko-KR', '98. 3. 5.', '1998-03-05 or 1898-03-05'],
    ['ja-JP', '98/3/5', '1998-03-05 or 1898-03-05'],
    [
      'hu-HU',
      '02. márc. 14.',
      '2002-03-14 or 1902-03-14 or 2014-03-02 or 1914-03-02',
    ],
    ['ja-JP', '１９０２／３／１４', '1902-03-14'],
    ['ko-KR', '1910. 12.', '1910-12'],
    ['ja-JP', '2003/1', '2003-01'],
    ['zh-CN', '1902年 三月', '1902-03'],
    ['zh-CN', '三月14日', 'XXXX-03-14'],
    ['zh-CN', '1902年3月14号', '1902-03-14'],
    ['zh-CN', '1902年3月14', 'unreadable'],
    ['zh-CN', '1902年3月4月', 'unreadable'],
    ['ja-JP', '3月', 'unreadable'],
    ['ja-JP', '1902年 March', '1902-03'],
    ['ja-JP', '14日', 'unreadable'],
    ['de-DE', 'am 14. März 1902', '1902-03-14'],
    ['fr-FR', 'le 14 mars 1902', '1902-03-14'],
    ['es-ES', 'el 14 de marzo del 1902', '1902-03-14'],
    ['it-IT', 'il 1° marzo 1902', '1902-03-01'],
    ['pt-PT', 'em março de 1902', '1902-03'],
    ['nl-NL', '1ste maart 1902', '1902-03-01'],
    ['pl-PL', '14 marca 1902 r.', '1902-03-14'],
    ['pl-PL', '14.03.1902 r.', '1902-03-14'],
    ['de-DE', 'den 14.3.1902', '1902-03-14'],
    ['bg-BG', '14.03.1902 г.', '1902-03-14'],
    ['it-IT', "l'11 marzo 1902", '1902-03-11'],
    ['it-IT', "l'11 marzo", 'XXXX-03-11'],
    ['it-IT', '1°2 marzo', 'unreadable'],
    // The word between them makes the number as often a year.
    ['es-ES', 'marzo de 14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ['es-ES', 'marzo del 14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ['pt-BR', 'março de 14', 'XXXX-03-14 or 2014-03 or 1914-03'],
    ['de-DE', 'Freitag, 14. März 1902', '1902-03-14'],
    ['de-DE', 'Fr., 14.3.1902', '1902-03-14'],
    ['da-DK', 'fredag den 14. marts 1902', '1902-03-14'],
    ['da-DK', 'fredag den 14.3.1902', '1902-03-14'],
    ['es-ES', 'mar, 11 mar 1902', '1902-03-11'],
    ['fr-FR', 'mar. 11 mars 1902', '1902-03-11'],
    ['pt-BR', 'terça-feira, 11 de março de 1902', '1902-03-11'],
    ['ja-JP', '1902年4月14日(月)', '1902-04-14'],
    ['ja-JP', '1902年4月14日月曜日', '1902-04-14'],
    ['ja-JP', '1902年3月4日(月)', 'other-weekday'],
    ['ja-JP', '1902/3/3(月)', '1902-03-03'],
    ['ko-KR', '1902년 3월 4일 (일)', 'other-weekday'],
    ['ko-KR', '1902. 3. 3. (월)', '1902-03-03'],
    ['zh-CN', '1902年3月14日星期五', '1902-03-14'],
    ['ko-KR', '1902년 3월 14일 금요일', '1902-03-14'],
    ['de-DE', 'Friday, March 14, 1902', '1902-03-14'],
    // The year may be an era's.
    ['zh-CN', '98年3月14日', 'unreadable'],
    ['ja-JP', "'98年3月14日", 'unreadable'],
    ['zh-TW', '93年3月14日', 'unreadable'],
    ['ko-KR', '98년 3월 14일', 'unreadable'],
    // Tuesday the 14th.
    ['fr-FR', 'mar. 14', 'unreadable'],
    ['ro-RO', 'marți 14', 'unreadable'],
    ['nl-NL', 'maa 14', 'unreadable'],
    // A year of the locale's own calendar.
    ['th-TH', '14/3/2510', 'unreadable'],
    ['fa-IR', '۱۴۰۲/۱/۵', 'unreadable'],
    ['th-TH', '14/3/45', 'unreadable'],
    ['th-TH', '2 มกราคม 2245', 'unreadable'],
    ['th-TH', 'มีนาคม 05', 'unreadable'],
    ['fa-IR', '۱۲/۲۳', 'unreadable'],
    ['ar-SA', '1402', 'unreadable'],
    ['en-SA', '1402', 'unreadable'],
    ['ar-SA', '14/3/1902', '1902-03-14'],
    ['ar-SA-u-ca-gregory', '1402', '1402'],
    ['th-TH', '14/3/1902', '1902-03-14'],
    // The year comes first only with the month's name.
    [
      'lv-LV',
      '02. g. 14. marts',
      '2002-03-14 or 1902-03-14 or 2014-03-02 or 1914-03-02',
    ],
    // Months written as two letters with dots.
    ['lo', '5 ກ.ພ. 2003', 'unreadable'],
    ['ja-JP', 'Mar 14, 1902', '1902-03-14'],
  ])('%s: %s is %s', (locale, text, date) => {
    expect(read(text, { locale })).toBe(date);
  });
});

// Chromium has no Kyrgyz.
test.runIf(Intl.DateTimeFormat.supportedLocalesOf('ky').length > 0)(
  'Kyrgyz may put the day before the month after a year',
  () => {
    expect(read('1998-05-02', { locale: 'ky' })).toBe(
      '1998-05-02 or 1998-02-05',
    );
  },
);

describe('readDate and formatPartialDate', () => {
  const parts = Array.from({ length: 12 }, (_, index) => index + 1).flatMap(
    (month) => [
      { day: 14, month, year: 1902 },
      { month, year: 1902 },
      { day: 5, month },
      { year: 1902 },
    ],
  );

  test.each(
    'ar-EG cs da de el en-GB en-US es fi fr he hi hu id it ja ko nl nb pl pt ro ru sv ta th tr uk zh zh-TW'.split(
      ' ',
    ),
  )('%s reads back what it writes', (locale) => {
    const written = parts.map((date) => formatPartialDate(date, { locale }));
    expect(written.map((text) => read(text, { locale }))).toEqual(
      parts.map((date) => toEDTF(date)),
    );
  });

  // Some of their months are two words, or a number.
  test.each(['eu', 'ga', 'mn', 'vi'])('%s is never misread', (locale) => {
    const misread = parts.filter((date) => {
      const reading = read(formatPartialDate(date, { locale }), { locale });
      return !new Set([toEDTF(date), 'unreadable']).has(reading);
    });
    expect(misread).toEqual([]);
  });
});

test('a two-digit year is no later than this one', () => {
  vi.useFakeTimers({ now: new Date(2030, 5, 1) });
  try {
    expect(shown(readDate('3/14/30', { locale: 'en-US' }))).toBe(
      '2030-03-14 or 1930-03-14',
    );
  } finally {
    vi.useRealTimers();
  }
});

test('marks for the direction of the text are ignored', () => {
  // An isolate around the date, with left-to-right, right-to-left and Arabic
  // letter marks in it.
  const marked = '%E2%81%A614%E2%80%8E/3%E2%80%8F/%D8%9C1902%E2%81%A9';
  expect(read(decodeURIComponent(marked))).toBe('1902-03-14');
});
