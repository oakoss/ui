import {
  CalendarDate,
  getLocalTimeZone,
  GregorianCalendar,
  toCalendar,
  today,
} from '@internationalized/date';
import { useId, useState } from 'react';
import {
  type DateValue,
  LabelContext,
  useSlottedContext,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { Button } from '#/components/ui/inputs/button';
import { Calendar } from '#/components/ui/inputs/calendar';
import { CalendarMonthYearSelect } from '#/components/ui/inputs/calendar-month-year-select';
import { Popover, PopoverTrigger } from '#/components/ui/overlays/popover';
import { defined } from '#/lib/cx';
import { type DateParts, type PartialDate, toEDTF } from '#/lib/partial-date';

import type { Limits, PartProps } from './use-partial-date-field';

// How far the calendar goes from this year without a minValue or maxValue.
const calendarYears = { after: 100, before: 400 };

// The calendar opens on the date typed, as far as it's known, and can stop at
// its year or month.
export function DateCalendar({
  field,
  isDisabled,
  limits,
  text,
}: { isDisabled: boolean } & Omit<PartProps, 'isWrong'>) {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const labelId = useSlottedContext(LabelContext)?.id;
  const known = field.date === null ? undefined : field.format(field.date);
  const name = text.calendarLabel(known);
  return (
    <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={name}
        {...defined({
          'aria-labelledby':
            labelId === undefined ? undefined : `${id} ${labelId}`,
        })}
        id={id}
        isDisabled={isDisabled}
        size="icon-sm"
      >
        <Icon.Calendar aria-hidden />
      </Button>
      <Popover aria-label={name} className="w-auto" placement="bottom end">
        <DateCalendarPanel
          field={field}
          limits={limits}
          onPick={(date) => {
            field.pick(date);
            setIsOpen(false);
          }}
          text={text}
        />
      </Popover>
    </PopoverTrigger>
  );
}

// A date as the calendar's, its missing parts today's year and the first month
// and day.
function calendarDay({ day = 1, month = 1, year }: DateParts): CalendarDate {
  return new CalendarDate(year ?? thisYear(), month, day);
}

// A limit of its own can lie past the years the calendar goes from today.
function calendarSpan({ maxValue, minValue }: Limits) {
  const now = thisYear();
  const from = Math.min(now, maxValue?.year ?? now) - calendarYears.before;
  const to = Math.max(now, minValue?.year ?? now) + calendarYears.after;
  const first = calendarDay(minValue ?? { year: Math.max(from, 1) });
  // CalendarDate moves a day past its month's last back to it.
  const last = calendarDay({
    day: 31,
    month: 12,
    ...(maxValue ?? { year: to }),
  });
  return { first, last: last.compare(first) < 0 ? first : last };
}

function DateCalendarPanel({
  field,
  limits,
  onPick,
  text,
}: { onPick: (date: PartialDate) => void } & Omit<PartProps, 'isWrong'>) {
  const { date, reading } = field;
  const { first, last } = calendarSpan(limits);
  const typed = date ?? ('dates' in reading ? reading.dates[0] : undefined);
  const [focused, setFocused] = useState(() =>
    within(calendarDay(typed ?? {}), first, last),
  );
  const isWhole = date?.day !== undefined && date.year !== undefined;
  return (
    <>
      <PartButtons
        field={field}
        limits={limits}
        month={focused}
        onPick={onPick}
        text={text}
      />
      <Calendar
        aria-label={text.calendarLabel()}
        createCalendar={() => new GregorianCalendar()}
        focusedValue={focused}
        heading={
          <CalendarMonthYearSelect visibleYears={last.year - first.year + 1} />
        }
        maxValue={last}
        minValue={first}
        onChange={(picked) => {
          const { day, month, year } = gregorian(picked);
          onPick({ day, month, year });
        }}
        onFocusChange={(next) => setFocused(gregorian(next))}
        value={isWhole ? calendarDay(date) : null}
      />
    </>
  );
}

function gregorian(date: DateValue): CalendarDate {
  const { day, month, year } = toCalendar(date, new GregorianCalendar());
  return new CalendarDate(year, month, day);
}

// Stops at the year or the month the calendar shows.
function PartButtons({
  field,
  limits: { minPrecision = 'year' },
  month: { month, year },
  onPick,
  text,
}: { month: CalendarDate; onPick: (date: PartialDate) => void } & Omit<
  PartProps,
  'isWrong'
>) {
  if (minPrecision === 'day') return null;
  const parts = [
    ...(minPrecision === 'year' ? [{ year }] : []),
    { month, year },
  ];
  return (
    <div className="flex flex-wrap gap-2 border-b border-border pb-3">
      {parts.map((part) => (
        <Button
          key={toEDTF(part)}
          onPress={() => onPick(part)}
          size="sm"
          variant="outline"
        >
          {text.onlyLabel(field.write(part))}
        </Button>
      ))}
    </div>
  );
}

function thisYear(): number {
  return today(getLocalTimeZone()).year;
}

function within(day: CalendarDate, first: CalendarDate, last: CalendarDate) {
  if (day.compare(first) < 0) return first;
  return day.compare(last) > 0 ? last : day;
}
