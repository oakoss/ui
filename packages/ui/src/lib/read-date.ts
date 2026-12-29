import {
  monthOf,
  plainText,
  weekdaysOf,
  type Words,
  wordsOf,
} from '#/lib/date-words';
import {
  dateOf,
  type DateParts,
  isWithin,
  type PartialDate,
  toEDTF,
  utc,
} from '#/lib/partial-date';

export type DateReading =
  | { date: PartialDate; status: 'read' }
  // More than one date fits. They're grouped by where the year is, its place in
  // the locale first, then the later year first.
  | { dates: PartialDate[]; status: 'choice' }
  // Written with a weekday that none of the dates it could be fell on.
  | { dates: PartialDate[]; status: 'other-weekday' }
  | { status: 'empty' }
  // A day its month doesn't have, as in 31 April.
  | { status: 'no-such-day' }
  | { status: 'unreadable' };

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
  // Written as a day, like 14th.
  isOrdinal: boolean;
  // One digit after a zero.
  isPadded: boolean;
  // Four digits, or two after an apostrophe.
  isYear: boolean;
  join: string;
  kind: 'number';
  unit?: undefined | Unit;
  value: number;
};

type Filler = { join: string; kind: 'filler'; word: string };

type NamedMonth = {
  // The weekdays it can name too: Spanish `mar` is March and Tuesday.
  days?: Set<number> | undefined;
  join: string;
  kind: 'month';
  month: number;
};

// `join` is the text between a piece and the one before it.
type Piece = DateNumber | Filler | NamedMonth | Weekday;

type Unit = 'day' | 'month' | 'year';

type Weekday = { days: Set<number>; join: string; kind: 'weekday' };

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
  'e',
  'eme',
  'er',
  'nd',
  'º',
  'rd',
  'st',
  'ste',
  'th',
]);
// In `March the 14` a number is the day; in `March of 14` it's as often the year.
const articles = new Set(['den', 'el', 'il', 'l', 'le', 'the']);
// A unit ends its number, whatever follows: 14日金曜日.
const tokens =
  /(?<quote>['’])?(?<digits>\d+)|(?<word>(?<=\d)[년월일号年日月]|\p{L}[\p{L}\p{M}]*)/gu;
// Longer than any date. Text pasted by mistake isn't worth reading.
const maxLength = 100;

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
  const found = datePieces(plainText(text), words, ownMonths(months));
  const { days, pieces } = found ?? { days: undefined, pieces: [] };
  const drafts = draftsOf(pieces, words, latest).filter(
    (draft) =>
      isPossible(draft) &&
      isAsWritten(draft, pieces) &&
      (days === undefined || draft.day !== undefined),
  );
  if (
    drafts.length === 0 ||
    drafts.some((draft) => isOtherCalendar(draft, words, latest))
  ) {
    return { status: 'unreadable' };
  }
  const dates = new Map(
    drafts
      .map((draft) => dateOf(draft))
      .filter((date) => date !== undefined)
      .map((date) => [toEDTF(date), date]),
  );
  return dates.size === 0
    ? { status: 'no-such-day' }
    : readingOf(
        Array.from(dates, ([, date]) => date),
        days,
      );
}

// The text's pieces without its weekday, and the days that can be.
function datePieces(
  text: string,
  words: Words,
  own: Map<string, number>,
): { days: Set<number> | undefined; pieces: Piece[] } | undefined {
  // As in Japanese: 1902年3月14日(金).
  const plain = text.replace(/\((\p{L}+)\.?\)$/u, (bracketed, word: string) =>
    weekdaysOf(word, words) && monthOf(word, words) === undefined
      ? `, ${word}`
      : bracketed,
  );
  const all = trimFillers(piecesOf(plain, words, own) ?? []);
  const [first, ...others] = all;
  const isWeekday =
    first?.kind === 'month' && others.some(({ kind }) => kind === 'month');
  const pieces: Piece[] =
    isWeekday && first.days
      ? [{ days: first.days, join: '', kind: 'weekday' }, ...others]
      : all;
  const start = pieces.findIndex(({ kind }) => kind !== 'weekday');
  const end = pieces.findLastIndex(({ kind }) => kind !== 'weekday') + 1;
  const rest = trimFillers(pieces.slice(start, end));
  if (rest.some(({ kind }) => kind === 'weekday')) {
    return undefined;
  }
  const named = [...pieces.slice(0, start), ...pieces.slice(end)].filter(
    (piece) => piece.kind === 'weekday',
  );
  // Portuguese `sexta-feira` is two words, the second in five days' names.
  const [day, ...more] = named.map((piece) => piece.days);
  const days =
    day &&
    new Set([...day].filter((one) => more.every((other) => other.has(one))));
  return days?.size === 0 ? undefined : { days, pieces: rest };
}

function draftOfUnits(pieces: Piece[]): DateParts[] {
  const draft: DateParts = {};
  for (const piece of pieces) {
    if (piece.kind === 'filler' || piece.kind === 'weekday') continue;
    const unit = piece.kind === 'month' ? 'month' : piece.unit;
    if (unit === undefined || draft[unit] !== undefined) return [];
    // 98年 may count an era's years.
    if (unit === 'year' && piece.kind === 'number' && !piece.isFull) return [];
    draft[unit] = piece.kind === 'month' ? piece.month : piece.value;
  }
  return [draft];
}

function draftsOf(pieces: Piece[], words: Words, latest: number): DateParts[] {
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
): DateParts[] {
  if (first === undefined || second === undefined || rest.length > 0) return [];
  // Two numbers with spaces around a hyphen are a range, unless one is a year
  // that ends the date.
  const isLoose = third !== undefined || second.isYear;
  const separator = separatorOf(second.join, isLoose);
  const isSame =
    third === undefined || separatorOf(third.join, isLoose) === separator;
  if (separator === undefined || !isSame) return [];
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
  if (second.isYear) return [];
  const monthNext = { day: third.value, month: second.value };
  const dayNext = { day: second.value, month: third.value };
  // Kyrgyz writes the year, the day and the month.
  const afterYear =
    isYearFirst && isDayFirst ? [monthNext, dayNext] : [monthNext];
  const yearFirst = withYears(yearsOf(first), afterYear);
  if (first.isYear) return yearFirst;
  return [
    ...(isYearFirst ? yearFirst : []),
    ...withYears(yearsOf(third), monthDays),
  ];
}

function draftsWithMonth(
  pieces: Piece[],
  [first, second, ...rest]: DateNumber[],
  { isYearFirst, isYearFirstNamed }: Words,
  yearsOf: (number: DateNumber) => number[],
): DateParts[] {
  if (first === undefined || rest.length > 0) return [];
  const at = pieces.findIndex(({ kind }) => kind === 'month');
  const monthPiece = pieces[at];
  if (monthPiece?.kind !== 'month') return [];
  const { month } = monthPiece;
  const to = pieces.indexOf(first);
  const between = pieces.slice(at + 1, to);
  const isNext = to > at;
  if (second === undefined) {
    const years = yearsOf(first).map((year) => ({ month, year }));
    if (first.isYear || first.value > 31) return years;
    const day = { day: first.value, month };
    // March 2002 is as often `Mar 02`, and a spreadsheet's `Mar-14` a year.
    const isEither =
      isNext &&
      (['-', '/'].includes(first.join) ||
        first.isPadded ||
        between.some(
          (piece) => piece.kind === 'filler' && !articles.has(piece.word),
        ));
    if (!isEither) return [day];
    return years.length > 0 ? [day, ...years] : [];
  }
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

// One number written as a year, 1902 or '02, is the draft's year, and one
// written as a day, 14th, its day.
function isAsWritten({ day, year }: DateParts, pieces: Piece[]): boolean {
  const numbers = pieces.filter((piece) => piece.kind === 'number');
  return (
    numbers.filter(({ isYear }) => isYear).length < 2 &&
    numbers.every(
      ({ isFull, isOrdinal, isYear, value }) =>
        (!isOrdinal || value === day) &&
        (!isYear || value === (isFull ? year : (year ?? 0) % 100)),
    )
  );
}

function isJoin(join: string, isStart: boolean): boolean {
  return isStart ? join === '' : /^[\s,./’'-]*$/u.test(join);
}

// A Thai 2510 or a Persian 1402 is a year of another calendar.
function isOtherCalendar(
  { year }: DateParts,
  { ownYears }: Words,
  latest: number,
): boolean {
  if (year === undefined) return false;
  return (
    Math.abs(latest + ownYears - year) < Math.abs(latest - year) ||
    (ownYears > 0 && year > latest + 100)
  );
}

function isPossible({ day, month, year }: DateParts): boolean {
  if (!isWithin(day ?? 1, 31) || !isWithin(year ?? 1, 9999)) return false;
  return month === undefined
    ? day === undefined
    : isWithin(month, 12) && (day ?? year) !== undefined;
}

function numberOf(
  digits: string,
  isMarked: boolean,
  join: string,
): DateNumber | undefined {
  if (digits.length === 3 || digits.length > 4) return undefined;
  const isFull = digits.length === 4;
  return {
    isFull,
    isOrdinal: false,
    isPadded: digits.length === 2 && digits.startsWith('0'),
    isYear: isFull || (isMarked && digits.length === 2),
    join,
    kind: 'number',
    value: Number(digits),
  };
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
    const { digits, quote, word = '' } = groups;
    if (!isJoin(join, end === 0)) return undefined;
    const last = pieces.at(-1);
    const number = isAfterDigits && last?.kind === 'number' ? last : undefined;
    if (number && join.trim() === '' && units.has(word)) {
      number.unit = units.get(word);
    } else if (number && join === '' && ordinals.has(word)) {
      number.isOrdinal = true;
    } else {
      // Italian `l'11` is the 11th, where `Mar'11` is a year.
      const isMarked =
        quote !== undefined && (join !== '' || last?.kind !== 'filler');
      const piece =
        digits === undefined
          ? wordPiece(word, join, words, own)
          : numberOf(digits, isMarked, join);
      if (piece === undefined) return undefined;
      pieces.push(piece);
    }
    isAfterDigits = digits !== undefined;
    end = index + token.length;
  }
  return /^[\s,.]*$/u.test(text.slice(end)) ? pieces : undefined;
}

function readingOf(
  dates: PartialDate[],
  days: Set<number> | undefined,
): DateReading {
  // With no year, a day can fall on any weekday.
  const fitting = dates.filter(
    ({ day, month, year }) =>
      days === undefined ||
      year === undefined ||
      days.has(utc(year, month ?? 1, day ?? 1).getUTCDay()),
  );
  const [date, ...others] = fitting;
  if (date === undefined) return { dates, status: 'other-weekday' };
  return others.length > 0
    ? { dates: fitting, status: 'choice' }
    : { date, status: 'read' };
}

// What joins two numbers of a date, or undefined for anything else.
function separatorOf(join: string, isLoose: boolean): string | undefined {
  if (/^\s+$/u.test(join)) return ' ';
  const pattern = isLoose ? /^\s*[./-]\s*$/u : /^[/-]$|^\.\s*$/u;
  return pattern.test(join) ? join.trim() : undefined;
}

function trimFillers(pieces: Piece[]): Piece[] {
  const kinds = pieces.map(({ kind }) => kind !== 'filler');
  return pieces.slice(kinds.indexOf(true), kinds.lastIndexOf(true) + 1);
}

function withYears(years: number[], monthDays: DateParts[]): DateParts[] {
  return years.flatMap((year) =>
    monthDays.map((monthDay) => ({ ...monthDay, year })),
  );
}

function wordPiece(
  word: string,
  join: string,
  words: Words,
  own: Map<string, number>,
): Piece | undefined {
  const month = own.get(word) ?? monthOf(word, words);
  const days = weekdaysOf(word, words);
  if (month !== undefined) return { days, join, kind: 'month', month };
  if (days) return { days, join, kind: 'weekday' };
  return words.fillers.has(word) ? { join, kind: 'filler', word } : undefined;
}
