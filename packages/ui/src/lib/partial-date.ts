export type DateReading =
  // More than one date fits: the locale's own order first, then the later year.
  | { date: PartialDate; status: 'read' }
  | { dates: PartialDate[]; status: 'choice' }
  | { status: 'empty' }
  // A day its month doesn't have, as in 31 April.
  | { status: 'no-such-day' }
  | { status: 'unreadable' };

// A date known in full, or only its year, month and year, or month and day.
export type PartialDate =
  | { day: number; month: number; year: number }
  | { day: number; month: number; year?: never }
  | { day?: never; month: number; year: number }
  | { day?: never; month?: never; year: number };

export type ReadDateOptions = {
  // The latest year a two-digit one can mean; this year if left out.
  latestYear?: number | undefined;
  // For month names and the order of numbers. English names are read too.
  locale?: string | undefined;
  // An app's own words for a month, one word each: `{ mch: 3 }`.
  months?: Record<string, number> | undefined;
};

type DateNumber = {
  // Written with four digits.
  isFull: boolean;
  // One digit after a zero.
  isPadded: boolean;
  // Four digits, or two after an apostrophe.
  isYear: boolean;
  join: string;
  kind: 'number';
  unit?: undefined | Unit;
  value: number;
};

type Draft = {
  day?: number | undefined;
  month?: number | undefined;
  year?: number | undefined;
};

type Filler = { join: string; kind: 'filler' };

// Undefined for a word in two months' names, as Irish and Mongolian have.
type MonthNames = Map<string, number | undefined>;

type NamedMonth = { join: string; kind: 'month'; month: number };

// `join` is the text between a piece and the one before it.
type Piece = DateNumber | Filler | NamedMonth;

type Unit = 'day' | 'month' | 'year';

type Words = {
  english: MonthNames;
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
  weekdays: Set<string>;
};

const units = new Map<string, Unit>([
  ['년', 'year'],
  ['월', 'month'],
  ['일', 'day'],
  ['号', 'day'],
  ['年', 'year'],
  ['日', 'day'],
  ['月', 'month'],
]);
const ordinals = new Set([
  'ª',
  'e',
  'eme',
  'er',
  'nd',
  'º',
  'rd',
  're',
  'st',
  'ste',
  'th',
]);
// The words before or after a date that its own formats don't show.
const dateWords = new Map([
  ['de', ['am', 'den', 'im']],
  ['en', ['in', 'of', 'on', 'the']],
  ['es', ['del', 'el', 'en']],
  ['fr', ['en', 'le']],
  ['it', ['del', 'il', 'l']],
  ['nl', ['op']],
  ['pl', ['r', 'roku', 'w']],
  ['pt', ['dia', 'do', 'em']],
]);
const tokens = /(?<quote>['’])?(?<digits>\d+)|(?<word>\p{L}[\p{L}\p{M}]*)/gu;
// Longer than any date. Text pasted by mistake isn't worth reading.
const maxLength = 100;
const wordsByLocale = new Map<string | undefined, Words>();

// Writes a date in the locale's own way, on the Gregorian calendar.
export function formatPartialDate(
  date: PartialDate,
  { locale }: { locale?: string | undefined } = {},
): string {
  const { day, month, year } = known(date);
  return dateFormat(locale, {
    ...(day !== undefined && { day: 'numeric' }),
    ...(month !== undefined && { month: 'long' }),
    ...(year !== undefined && { year: 'numeric' }),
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

// Reads a date typed any usual way, whole or in part. It never picks between
// two dates that fit, and leaves text it can't read all of, such as `abt 1850`
// or `1880-1885`, to the app.
export function readDate(
  text: string,
  { latestYear, locale, months = {} }: ReadDateOptions = {},
): DateReading {
  if (text.trim() === '') return { status: 'empty' };
  if (text.length > maxLength) return { status: 'unreadable' };
  const words = wordsOf(locale);
  const latest = latestYear ?? new Date().getFullYear();
  const pieces = piecesOf(plainText(text), words, ownMonths(months));
  const drafts = draftsOf(pieces ?? [], words, latest)
    .filter(
      ({ day = 1, month = 1, year = 1 }) =>
        isWithin(day, 31) && isWithin(month, 12) && isWithin(year, 9999),
    )
    .filter(({ day, month, year }) =>
      month === undefined ? day === undefined : (day ?? year) !== undefined,
    );
  // A Thai 2510 or a Persian 1402 is a year of another calendar.
  const { ownYears } = words;
  const isOtherCalendar = drafts.some(
    ({ year = latest }) =>
      Math.abs(latest + ownYears - year) < Math.abs(latest - year) ||
      (ownYears > 0 && year > latest + 100),
  );
  if (isOtherCalendar || drafts.length === 0) return { status: 'unreadable' };
  const dates = new Map(
    drafts
      .map((draft) => dateOf(draft))
      .filter((date) => date !== undefined)
      .map((date) => [toEDTF(date), date]),
  );
  const [date, ...others] = dates.values();
  if (date === undefined) return { status: 'no-such-day' };
  return others.length > 0
    ? { dates: [date, ...others], status: 'choice' }
    : { date, status: 'read' };
}

// Writes a date to store or send, in the Library of Congress's extension of ISO
// 8601: `1902`, `1902-03`, `1902-03-14`, and `XXXX-03-14` with no year.
export function toEDTF(date: PartialDate): string {
  const { day, month, year } = known(date);
  return [
    year === undefined ? 'XXXX' : String(year).padStart(4, '0'),
    ...[month, day]
      .filter((part) => part !== undefined)
      .map((part) => String(part).padStart(2, '0')),
  ].join('-');
}

function dateFormat(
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
function dateOf({ day, month, year }: Draft): PartialDate | undefined {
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

// Each script's digits sit in a run of ten from its zero.
function digitValue(digit: string): number {
  const code = digit.codePointAt(0) ?? 0;
  let zero = code;
  while (/^\p{Nd}$/u.test(String.fromCodePoint(zero - 1))) zero -= 1;
  return (code - zero) % 10;
}

function draftOfUnits(pieces: Piece[]): Draft[] {
  const draft: Draft = {};
  for (const piece of pieces) {
    if (piece.kind === 'filler') continue;
    const unit = piece.kind === 'month' ? 'month' : piece.unit;
    if (unit === undefined || draft[unit] !== undefined) return [];
    // 98年 may count an era's years.
    if (unit === 'year' && piece.kind === 'number' && !piece.isYear) return [];
    draft[unit] = piece.kind === 'month' ? piece.month : piece.value;
  }
  return [draft];
}

function draftsOf(pieces: Piece[], words: Words, latest: number): Draft[] {
  const numbers = pieces.filter((piece) => piece.kind === 'number');
  if (numbers.some(({ unit }) => unit !== undefined)) {
    return draftOfUnits(pieces);
  }
  // Two digits may be another calendar's year.
  const yearsOf = (number: DateNumber) =>
    number.isFull || words.ownYears === 0 ? fullYears(number, latest) : [];
  const months = pieces.filter((piece) => piece.kind === 'month');
  if (months.length > 0) {
    return months.length > 1
      ? []
      : draftsWithMonth(pieces, numbers, words, yearsOf);
  }
  if (numbers.length === 1) {
    return numbers
      .filter(({ isYear }) => isYear)
      .flatMap((number) => yearsOf(number).map((year) => ({ year })));
  }
  return pieces.length === numbers.length
    ? draftsOfNumbers(numbers, words, yearsOf)
    : [];
}

// Numbers alone: a month and a year, a month and a day, or all three.
function draftsOfNumbers(
  [first, second, third, ...rest]: DateNumber[],
  { isDayFirst, isYearFirst, isYearSlashMonth, ownYears }: Words,
  yearsOf: (number: DateNumber) => number[],
): Draft[] {
  if (first === undefined || second === undefined || rest.length > 0) return [];
  // Two numbers with spaces around a hyphen are a range, unless one is a year
  // that ends the date.
  const isLoose = third !== undefined || second.isYear;
  const separator = separatorOf(second.join, isLoose);
  const isSame =
    third === undefined || separatorOf(third.join, isLoose) === separator;
  if (
    separator === undefined ||
    !isSame ||
    (second.isYear === first.isYear && first.isYear)
  )
    return [];
  const dayFirst = { day: first.value, month: second.value };
  const monthFirst = { day: second.value, month: first.value };
  // Dots are day first in every locale that writes the day first.
  const sure = separator === '.' ? [dayFirst] : [dayFirst, monthFirst];
  const monthDays = isDayFirst ? sure : [monthFirst, dayFirst];
  if (third === undefined) {
    if (separator === ' ') return [];
    if (first.isYear) {
      // 1711/12 is one year by two calendars as often as a December.
      const isMonth = separator !== '/' || isYearSlashMonth;
      const years = isMonth ? yearsOf(first) : [];
      return years.map((year) => ({ month: second.value, year }));
    }
    if (second.isYear || second.value > 31) {
      return yearsOf(second).map((year) => ({ month: first.value, year }));
    }
    // The numbers may be another calendar's month and day.
    return ownYears === 0 ? monthDays : [];
  }
  if (second.isYear || (first.isYear && third.isYear)) return [];
  const monthNext = { day: third.value, month: second.value };
  const dayNext = { day: second.value, month: third.value };
  // Kyrgyz writes the year, the day and the month.
  const afterYear =
    isYearFirst && isDayFirst ? [monthNext, dayNext] : [monthNext];
  const yearFirst = withYears(yearsOf(first), afterYear);
  if (first.isYear) return yearFirst;
  return [
    ...(isYearFirst && !third.isYear ? yearFirst : []),
    ...withYears(yearsOf(third), monthDays),
  ];
}

function draftsWithMonth(
  pieces: Piece[],
  [first, second, ...rest]: DateNumber[],
  { isYearFirst, isYearFirstNamed }: Words,
  yearsOf: (number: DateNumber) => number[],
): Draft[] {
  if (first === undefined || rest.length > 0) return [];
  const at = pieces.findIndex(({ kind }) => kind === 'month');
  const monthPiece = pieces[at];
  if (monthPiece?.kind !== 'month') return [];
  const { month } = monthPiece;
  const after = pieces.slice(at + 1).find(({ kind }) => kind !== 'filler');
  const isNext = after === first;
  if (second === undefined) {
    const years = yearsOf(first).map((year) => ({ month, year }));
    if (first.isYear || first.value > 31) return years;
    const day = { day: first.value, month };
    // March 2002 is as often `Mar 02`, and a spreadsheet's `Mar-14` a year.
    const isEither =
      isNext && (['-', '/'].includes(first.join) || first.isPadded);
    if (!isEither) return [day];
    return years.length > 0 ? [day, ...years] : [];
  }
  if (first.isYear && second.isYear) return [];
  // Side by side, two numbers are a day and a year only after the month. Any
  // other pair, or one joined its own way, is a range or a year by two
  // calendars: 14 15 March, March 14-15, March 1711/12.
  if (pieces.indexOf(second) - pieces.indexOf(first) === 1) {
    if (!isNext || first.isYear) return [];
    const isPlain = second.isFull || /^\s*,?\s*$/u.test(second.join);
    if (!isPlain && second.join !== first.join) return [];
  }
  const yearFirst = yearsOf(first).map((year) => ({
    day: second.value,
    month,
    year,
  }));
  if (first.isYear) return yearFirst;
  return [
    // Hungarian's `02. márc. 14.` is in 2002.
    ...((isYearFirst || isYearFirstNamed) && !second.isYear ? yearFirst : []),
    ...yearsOf(second).map((year) => ({ day: first.value, month, year })),
  ];
}

// A two-digit year can be in this century or the one before, but not ahead.
function fullYears({ isFull, value }: DateNumber, latest: number): number[] {
  if (isFull) return [value];
  const inCentury = latest - (latest % 100) + value;
  const year = inCentury > latest ? inCentury - 100 : inCentury;
  return [year, year - 100];
}

function isWithin(value: number, most: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= most;
}

function known(date: PartialDate): PartialDate {
  const found = dateOf(date);
  if (found) return found;
  throw new RangeError(`No such date: ${JSON.stringify(date)}`);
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

function monthOf(word: string, words: Words): number | undefined {
  const { english, months, weekdays } = words;
  if (months.has(word)) return months.get(word);
  // French `mar. 14` is a Tuesday.
  if ([...weekdays].some((name) => name.startsWith(word))) return undefined;
  const begun = (names: MonthNames) =>
    [...names]
      .filter(([name]) => word.length > 2 && name.startsWith(word))
      .map(([, month]) => month);
  const found = new Set([
    ...begun(months),
    ...(english.has(word) ? [english.get(word)] : begun(english)),
  ]);
  return found.size === 1 ? [...found][0] : undefined;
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
  const [prefix = ''] =
    /\p{L}+$/u.exec(plainText(parts[at - 1]?.value ?? '')) ?? [];
  return [
    [name, isWhole],
    [prefix + name, isWhole],
  ];
}

function ownMonths(months: Record<string, number>): Map<string, number> {
  return new Map(
    Object.entries(months).map(([word, month]) => [plainText(word), month]),
  );
}

// The text's numbers, month and other known words, in order, or undefined when
// anything else is in it.
function piecesOf(
  text: string,
  words: Words,
  own: Map<string, number>,
): Piece[] | undefined {
  const pieces: Piece[] = [];
  let end = 0;
  let isAfterDigits = false;
  for (const { 0: token, groups = {}, index } of text.matchAll(tokens)) {
    const join = text.slice(end, index);
    const isFirst = end === 0;
    if (!/^[\s,./’'-]*$/u.test(join) || (isFirst && join !== '')) {
      return undefined;
    }
    const { digits, quote, word = '' } = groups;
    const last = pieces.at(-1);
    if (digits !== undefined) {
      if (digits.length === 3 || digits.length > 4) return undefined;
      const isFull = digits.length === 4;
      const isYear = isFull || (quote !== undefined && digits.length === 2);
      pieces.push({
        isFull,
        isPadded: digits.length === 2 && digits.startsWith('0'),
        isYear,
        join,
        kind: 'number',
        value: Number(digits),
      });
    } else if (isAfterDigits && last?.kind === 'number' && units.has(word)) {
      last.unit = units.get(word);
    } else if (!(isAfterDigits && join === '' && ordinals.has(word))) {
      const month = own.get(word) ?? monthOf(word, words);
      if (month === undefined && !words.fillers.has(word)) return undefined;
      pieces.push(
        month === undefined
          ? { join, kind: 'filler' }
          : { join, kind: 'month', month },
      );
    }
    isAfterDigits = digits !== undefined;
    end = index + token.length;
  }
  return /^[\s,.]*$/u.test(text.slice(end)) ? pieces : undefined;
}

// Lower case with no accents, any script's digits as 0 to 9, and the full
// width forms Japanese keyboards type as plain ones.
function plainText(text: string): string {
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
    .replaceAll(/(?<=\d)°/gu, '')
    .toLowerCase()
    .trim();
}

// What joins two numbers of a date, or undefined for anything else.
function separatorOf(join: string, isLoose: boolean): string | undefined {
  if (/^\s+$/u.test(join)) return ' ';
  const pattern = isLoose ? /^\s*[./-]\s*$/u : /^[/-]$|^\.\s*$/u;
  return pattern.test(join) ? join.trim() : undefined;
}

// Years below 100 would be read as 19xx by Date.UTC.
function utc(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function weekdayNames(locale: string | undefined): Set<string> {
  const formats = (['long', 'short'] as const).map((weekday) =>
    dateFormat(locale, { weekday }),
  );
  return new Set(
    Array.from({ length: 7 }, (_, index) => utc(2000, 7, index + 1)).flatMap(
      (day) => formats.flatMap((format) => wordsIn(format.format(day))),
    ),
  );
}

function withYears(years: number[], monthDays: Draft[]): Draft[] {
  return years.flatMap((year) =>
    monthDays.map((monthDay) => ({ ...monthDay, year })),
  );
}

function wordsIn(text: string): string[] {
  return plainText(text).match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
}

// What a locale's dates are made of. Its month names are read alone, with a
// year and in a whole date, since Greek and Polish change them.
function wordsOf(locale: string | undefined): Words {
  const existing = wordsByLocale.get(locale);
  if (existing) return existing;
  const day = utc(2000, 7, 2);
  const orderOf = (month: 'long' | 'numeric') =>
    dateFormat(locale, { day: 'numeric', month, year: 'numeric' })
      .formatToParts(day)
      .map(({ type }) => type)
      .filter((type) => type !== 'literal');
  const order = orderOf('numeric');
  const own = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    year: 'numeric',
  });
  const { calendar, locale: found } = own.resolvedOptions();
  const [ownYear = '2000'] =
    calendar === 'gregory'
      ? []
      : (/\d+/u.exec(plainText(own.format(day))) ?? []);
  const { language } = new Intl.Locale(found);
  const [inEnglish = [], inLanguage = []] = ['en', language].map((name) =>
    dateWords.get(name),
  );
  const fillers = new Set(['d', 'de', ...inEnglish, ...inLanguage]);
  const yearMonth = dateFormat(locale, { month: 'numeric', year: 'numeric' });
  const words = {
    english: monthNames('en', fillers),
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
