import { dateFormat, utc } from '#/lib/partial-date';

export type Words = {
  english: MonthNames;
  englishWeekdays: WeekdayNames;
  fillers: Set<string>;
  isDayFirst: boolean;
  isYearFirst: boolean;
  // With the month's name, which some locales order another way.
  isYearFirstNamed: boolean;
  // As Japanese does. Elsewhere 1711/12 is as often one year by two calendars.
  isYearSlashMonth: boolean;
  months: MonthNames;
  // How far ahead the locale's own calendar counts its years.
  ownYears: number;
  weekdays: WeekdayNames;
};

// Undefined for a word in two months' names, as Irish and Mongolian have.
type MonthNames = Map<string, number | undefined>;

type WeekdayNames = Map<string, Set<number>>;

// The words before or after a date that its own formats don't show.
const dateWords = new Map([
  ['da', ['den']],
  ['de', ['am', 'den', 'im']],
  ['en', ['in', 'of', 'on', 'the']],
  ['es', ['del', 'el', 'en']],
  ['fr', ['en', 'le']],
  ['it', ['del', 'il', 'l']],
  ['nl', ['op']],
  ['pl', ['r', 'roku', 'w']],
  ['pt', ['dia', 'em']],
]);
const wordsByLocale = new Map<string | undefined, Words>();

export function monthOf(word: string, words: Words): number | undefined {
  const { english, months, weekdays } = words;
  if (months.has(word)) return months.get(word);
  // French `mar. 14` is a Tuesday.
  if ([...weekdays].some(([name]) => name.startsWith(word))) return undefined;
  const begun = (names: MonthNames) =>
    [...names]
      .filter(([name]) => word.length > 2 && name.startsWith(word))
      .map(([, month]) => month);
  const found = new Set([...begun(months), ...begun(english)]);
  return found.size === 1 ? [...found][0] : undefined;
}

// Lower case with no accents, any script's digits as 0 to 9, and the full
// width forms Japanese keyboards type as plain ones. Turkish ı becomes i, since
// its capital is a plain I.
export function plainText(text: string): string {
  return text
    .replaceAll(/[\u{FF01}-\u{FF5E}]/gu, (wide) =>
      String.fromCodePoint((wide.codePointAt(0) ?? 0) - 65_248),
    )
    .normalize('NFD')
    .replaceAll(
      /[\u{300}-\u{36F}\u{61C}\u{200E}\u{200F}\u{2066}-\u{2069}]/gu,
      '',
    )
    .normalize('NFC')
    .replaceAll(/\p{Nd}/gu, (digit) => String(digitValue(digit)))
    .replaceAll('،', ',')
    .replaceAll(/[\u{2010}\u{2011}]/gu, '-')
    .replaceAll('°', 'º')
    .toLowerCase()
    .replaceAll('ı', 'i')
    .trim();
}

// The days a word can name, in the locale or in English, as `fri` does.
export function weekdaysOf(
  word: string,
  { englishWeekdays, weekdays }: Words,
): Set<number> | undefined {
  for (const names of [weekdays, englishWeekdays]) {
    const exact = names.get(word);
    if (exact) return exact;
    const begun = [...names]
      .filter(([name]) => word.length > 2 && name.startsWith(word))
      .flatMap(([, days]) => [...days]);
    if (begun.length > 0) return new Set(begun);
  }
  return undefined;
}

// What a locale's dates are made of. Its month names are read alone, with a
// year and in a whole date, since Greek and Polish change them.
export function wordsOf(locale: string | undefined): Words {
  const existing = wordsByLocale.get(locale);
  if (existing) return existing;
  const day = utc(2000, 7, 2);
  const orderOf = (month: 'long' | 'numeric') =>
    dateFormat(locale, { day: 'numeric', month, year: 'numeric' })
      .formatToParts(day)
      .map(({ type }) => type)
      .filter((type) => type !== 'literal');
  const order = orderOf('numeric');
  const { locale: found } = new Intl.DateTimeFormat(locale).resolvedOptions();
  const { language } = new Intl.Locale(found);
  // Browsers disagree on Saudi Arabia's calendar, and Hijri years are in use.
  // One that doesn't know en-SA answers for en, so this reads the locale asked for.
  const { calendar, region } = new Intl.Locale(locale ?? found);
  const isHijri = calendar === undefined && region === 'SA';
  const own = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    year: 'numeric',
    ...(isHijri && { calendar: 'islamic-umalqura' }),
  });
  const [ownYear] = /\d+/u.exec(plainText(own.format(day))) ?? ['2000'];
  const [inEnglish = [], inLanguage = []] = ['en', language].map((name) =>
    dateWords.get(name),
  );
  const fillers = new Set(['d', 'de', ...inEnglish, ...inLanguage]);
  const yearMonth = dateFormat(locale, { month: 'numeric', year: 'numeric' });
  const words = {
    english: monthNames('en', fillers),
    englishWeekdays: weekdayNames('en'),
    fillers,
    isDayFirst: order.indexOf('day') < order.indexOf('month'),
    isYearFirst: order[0] === 'year',
    isYearFirstNamed: orderOf('long')[0] === 'year',
    isYearSlashMonth: /^\d{4}\//u.test(plainText(yearMonth.format(day))),
    months: monthNames(locale, fillers),
    ownYears: Number(ownYear) - 2000,
    weekdays: weekdayNames(locale),
  };
  wordsByLocale.set(locale, words);
  return words;
}

// Each script's digits sit in a run of ten from its zero.
function digitValue(digit: string): number {
  const code = digit.codePointAt(0) ?? 0;
  let zero = code;
  while (/^\p{Nd}$/u.test(String.fromCodePoint(zero - 1))) zero -= 1;
  return (code - zero) % 10;
}

// Each name's month in the locale, and adds the words around it to fillers.
function monthNames(
  locale: string | undefined,
  fillers: Set<string>,
): MonthNames {
  const names: MonthNames = new Map();
  const numeric = 'numeric';
  // Node 26 crashes on a short month and a year in Scottish Gaelic.
  const formats = [
    dateFormat(locale, { month: 'long' }),
    dateFormat(locale, { month: 'long', year: numeric }),
    dateFormat(locale, { day: numeric, month: 'long', year: numeric }),
    dateFormat(locale, { month: 'short' }),
    dateFormat(locale, { day: numeric, month: 'short', year: numeric }),
  ];
  for (let month = 1; month <= 12; month += 1) {
    const written = formats.map((format) =>
      format.formatToParts(utc(2000, month, 1)),
    );
    for (const { type, value } of written.flat()) {
      if (type !== 'literal') continue;
      for (const word of wordsIn(value)) fillers.add(word);
    }
    const found = written.flatMap((parts) => namesOf(parts));
    for (const [name, isWhole] of found) {
      const other = names.has(name) ? names.get(name) : month;
      names.set(name, isWhole && other === month ? month : undefined);
    }
  }
  return names;
}

// The words that name a date's month, and whether each does so alone. One of
// several words, as in Lao's `ກ.ພ.`, doesn't.
function namesOf(parts: Intl.DateTimeFormatPart[]): [string, boolean][] {
  const at = parts.findIndex(({ type }) => type === 'month');
  const found = wordsIn(parts[at]?.value ?? '');
  const name = found.at(-1);
  if (name === undefined) return [];
  // Catalan's months are `de març` and `d’abril`.
  const isWhole = found.slice(0, -1).every((word) => /^de?$/u.test(word));
  // Hebrew joins its `in` to the name.
  const [prefix = ''] = /\p{L}+$/u.exec(parts[at - 1]?.value ?? '') ?? [];
  return [
    [name, isWhole],
    [plainText(prefix) + name, isWhole],
  ];
}

// Each word in a weekday's name with the days it can mean, Sunday as 0:
// Portuguese `feira` is in five of them.
function weekdayNames(locale: string | undefined): WeekdayNames {
  const names: WeekdayNames = new Map();
  const formats = (['long', 'short'] as const).map((weekday) =>
    dateFormat(locale, { weekday }),
  );
  for (let day = 0; day < 7; day += 1) {
    const date = utc(2000, 10, day + 1);
    const found = formats.flatMap((format) => wordsIn(format.format(date)));
    for (const word of found) {
      names.set(word, new Set([...(names.get(word) ?? []), day]));
    }
  }
  return names;
}

function wordsIn(text: string): string[] {
  return plainText(text).match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
}
