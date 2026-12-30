import {
  DateFormatter,
  Time,
  toCalendar,
  toCalendarDate,
  toCalendarDateTime,
  toTime,
  toZoned,
} from '@internationalized/date';
import {
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  DateField as AriaDateField,
  type DateFieldProps as AriaDateFieldProps,
  DateInput as AriaDateInput,
  type DateInputProps as AriaDateInputProps,
  DateSegment as AriaDateSegment,
  type DateSegmentProps as AriaDateSegmentProps,
  type DateFieldState,
  DateFieldStateContext,
  type DateValue,
  GroupContext,
  TimeFieldStateContext,
  useLocale,
  useSlottedContext,
} from 'react-aria-components';

import type { FieldMessages, Shortcut } from '#/components/ui/inputs/field';
import type { InputSize } from '#/components/ui/inputs/input';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import { useStrings } from '#/components/strings-provider';
import {
  DecoratedInputGroup,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  missingFields,
  useValueMissing,
} from '#/components/ui/inputs/report-value-missing';
import { announce } from '#/lib/announce';
import { cn, cx, defined } from '#/lib/cx';
import { plainText } from '#/lib/date-words';
import {
  type DateLimits,
  fromISODate,
  type PastedDate,
  pastedDate,
  toISODate,
} from '#/lib/pasted-date';

export type DateFieldGroupProps = {
  children: Exclude<ReactNode, boolean | null | undefined>;
  size?: InputSize | undefined;
} & InputGroupSlots;

export type DateFieldLayoutProps = { size?: InputSize } & FieldMessages &
  InputGroupSlots;

export type DateFieldProps<T extends DateValue = DateValue> = {
  errorTiming?: ErrorTiming;
  granularity?: GranularityOf<T> | undefined;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaDateFieldProps<T>, 'children' | 'granularity'> &
  Shortcut<DateFieldLayoutProps>;

export type DateInputProps = Omit<AriaDateInputProps, 'children'>;

// React Aria throws when the granularity is finer than the value holds: a
// CalendarDate has no hour.
export type GranularityOf<T extends DateValue> = T extends { hour: number }
  ? NonNullable<AriaDateFieldProps<T>['granularity']>
  : 'day';

type DateHints = {
  placeholderValue?: DateValue | null | undefined;
} & DateLimits;

// A paste to read out, with the field's value before it and the one it set.
type Paste = { before: string; date: PastedDate; value?: string };

type Segment = AriaDateSegmentProps['segment'];

const defaultStrings = { pasteError: 'Couldn’t use the pasted text.' };

declare global {
  interface OakossUiStrings {
    dateField: typeof defaultStrings;
  }
}

// What a paste needs of a field's or picker's own props, which React Aria keeps
// from its segments.
export const DateHintsContext = createContext<DateHints | null>(null);

export function hintsOf({
  maxValue,
  minValue,
  placeholderValue,
}: DateHints): DateHints {
  return { maxValue, minValue, placeholderValue };
}

// A copied date in ISO form, since its text can lose the time or calendar.
const ownType = 'application/x-oakoss-date';

// React Aria gives a press that misses every segment to one of its choosing, so
// each is as tall as the field; ::before paints the focus fill at the text's
// height. Text on a Highlight fill opts out of forced colors, or the backplate
// covers it. Segments are spans, so a disabled one paints GrayText itself.
const segmentClass =
  'relative isolate flex items-center self-stretch px-0.5 whitespace-pre tabular-nums caret-transparent outline-none before:absolute before:inset-0 before:-z-1 before:my-auto before:h-lh before:rounded-xs type-literal:px-0 data-placeholder:text-muted-foreground focus:text-accent-foreground focus:before:bg-accent focus:data-invalid:text-destructive-foreground focus:data-invalid:before:bg-destructive forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:focus:before:bg-[Highlight] forced-colors:data-disabled:text-[GrayText]';

// The first segment that isn't a literal covers the field's start padding too.
// Physical sides, since React Aria lays segments out left to right.
const startClass =
  'nth-[1_of_:not([data-type=literal])]:after:absolute nth-[1_of_:not([data-type=literal])]:after:inset-y-0 nth-[1_of_:not([data-type=literal])]:after:-left-control-x nth-[1_of_:not([data-type=literal])]:after:w-control-x rtl:nth-[1_of_:not([data-type=literal])]:after:-right-control-x rtl:nth-[1_of_:not([data-type=literal])]:after:left-auto';

export function DateField<T extends DateValue = DateValue>({
  children,
  className,
  granularity,
  size,
  ...rest
}: DateFieldProps<T>) {
  const { props, ...missing } = useValueMissing(missingFields.dateField, rest);
  const { decorations, fieldProps, layout } = useFieldShortcut(
    missing.messages,
    props,
  );
  return (
    <DateHintsContext value={hintsOf(props)}>
      <AriaDateField<T>
        {...fieldProps}
        {...defined({ granularity })}
        className={cx('flex flex-col gap-2', className)}
        data-slot="date-field"
        ref={missing.fieldRef}
      >
        {children === undefined
          ? layout(
              <>
                <DateFieldGroup size={size} {...decorations}>
                  <DateInput />
                </DateFieldGroup>
                {missing.report}
              </>,
            )
          : missing.layout(children)}
      </AriaDateField>
    </DateHintsContext>
  );
}

// The InputGroup takes only the field's state from the GroupContext meant for
// the DateInput; with its name too, the field would be announced as two groups.
export function DateFieldGroup({
  children,
  size,
  ...decorations
}: DateFieldGroupProps) {
  const group = use(GroupContext);
  const state = useSlottedContext(GroupContext);
  return (
    <GroupContext
      value={defined({
        isDisabled: state?.isDisabled,
        isInvalid: state?.isInvalid,
      })}
    >
      <DecoratedInputGroup axis="inline" size={size} {...decorations}>
        <GroupContext value={group}>{children}</GroupContext>
      </DecoratedInputGroup>
    </GroupContext>
  );
}

export function DateInput({ className, ...props }: DateInputProps) {
  return (
    <AriaDateInput
      {...props}
      className={cx(
        dateScrollStyles({
          className:
            'min-w-0 cursor-text whitespace-nowrap disabled:cursor-default',
        }),
        className,
      )}
      data-slot="date-input"
    >
      {(segment) => <DateSegment segment={segment} />}
    </AriaDateInput>
  );
}

// The row a date's segments scroll in, so a long locale keeps one line.
export function dateScrollStyles({ className }: { className?: string } = {}) {
  return cn(
    'flex flex-1 [scrollbar-width:none] items-center self-stretch overflow-x-auto px-control-x',
    className,
  );
}

export function DateSegment({
  children,
  className,
  ...props
}: AriaDateSegmentProps) {
  const ref = useRef<HTMLDivElement>(null);
  useClipboard(ref, props.segment);
  return (
    <AriaDateSegment
      {...props}
      className={cx([segmentClass, startClass], className)}
      data-slot="date-segment"
      ref={ref}
    >
      {/* A flex item keeps a separator that's only a space. */}
      {children ??
        (({ text, type }) => (type === 'literal' ? <span>{text}</span> : text))}
    </AriaDateSegment>
  );
}

const timeUnits = ['hour', 'minute', 'second'] as const;

const dateTypes: ReadonlySet<Segment['type']> = new Set([
  'day',
  'era',
  'month',
  'year',
]);

const numberTypes: ReadonlySet<Segment['type']> = new Set([
  'day',
  'month',
  'year',
  ...timeUnits,
]);

// A pasted date as a whole value of the field's own type, with the time the
// field shows where the paste has none.
function dateValueOf(
  date: PastedDate,
  state: DateFieldState,
  placeholder: DateValue | null | undefined,
): DateValue {
  const type = state.value ?? state.defaultValue ?? placeholder;
  if (!hasPart(state, 'hour') && !(type && 'hour' in type)) {
    return toCalendarDate(date);
  }
  const pasted = 'hour' in date ? toTime(date) : shownTime(state);
  const units = timeUnits.filter((unit) => hasPart(state, unit));
  const shown = Object.fromEntries(units.map((unit) => [unit, pasted[unit]]));
  const hidden = type && 'hour' in type ? toTime(type) : new Time();
  const whole = toCalendarDateTime(toCalendarDate(date), hidden.set(shown));
  if (!type || !('timeZone' in type)) return whole;
  // A time that comes twice as clocks go back stays the one it was.
  return state.value && whole.compare(toCalendarDateTime(state.value)) === 0
    ? state.value
    : toZoned(whole, type.timeZone);
}

function hasPart({ segments }: DateFieldState, unit: Segment['type']) {
  return segments.some(({ type }) => type === unit);
}

function isAllowed(
  value: number,
  { maxValue = 0, minValue = 0, type }: Segment,
  isGregorian: boolean,
) {
  // 26 alone could be any century's.
  const least = type === 'year' && isGregorian ? 1000 : minValue;
  return numberTypes.has(type) && value >= least && value <= maxValue;
}

function isFilled({ segments }: Pick<DateFieldState, 'segments'>) {
  return segments.every(({ isPlaceholder }) => !isPlaceholder);
}

// Whether a field shows this date. It keeps its last value while an edit is
// unfinished or no real date.
function isShown(date: DateValue, { calendar, segments }: DateFieldState) {
  const { day, month, year } = toCalendar(date, calendar);
  const parts = new Map(segments.map(({ type, value }) => [type, value]));
  return (
    parts.get('day') === day &&
    parts.get('month') === month &&
    parts.get('year') === year
  );
}

// Whether a field took a paste: its value is the pasted one, or an app's own
// answer to it. A date with no time yet makes no value, only what's shown.
function isTaken({ before, date, value }: Paste, state: DateFieldState) {
  const now = String(state.value);
  return (
    isShown(date, state) &&
    (value === undefined || now === value || now !== before)
  );
}

// Read from the segments, since a time that a clock change skips on one day is
// real on another.
function shownTime({ segments }: DateFieldState): Time {
  const parts = new Map(segments.map(({ type, value }) => [type, value ?? 0]));
  const hour = parts.get('hour') ?? 0;
  const halfDay = parts.get('dayPeriod');
  return new Time(
    halfDay === undefined ? hour : (hour % 12) + halfDay * 12,
    parts.get('minute'),
    parts.get('second'),
  );
}

// The date a field shows, with its time if the paste had one.
function spoken(state: DateFieldState, locale: string, hasTime: boolean) {
  return new DateFormatter(locale, {
    calendar: state.calendar.identifier,
    day: 'numeric',
    month: 'long',
    timeZone: timeZoneOf(state),
    year: 'numeric',
    ...(hasTime && {
      ...(hasPart(state, 'hour') && { hour: 'numeric' }),
      ...(hasPart(state, 'minute') && { minute: '2-digit' }),
      ...(hasPart(state, 'second') && { second: '2-digit' }),
    }),
  }).format(state.dateValue);
}

function timeZoneOf({ dateFormatter }: DateFieldState) {
  return dateFormatter.resolvedOptions().timeZone;
}

// Copies the whole date from any of its segments, and pastes a whole date or
// one segment's number. React Aria does neither.
function useClipboard(ref: RefObject<HTMLElement | null>, segment: Segment) {
  const dateState = use(DateFieldStateContext);
  const timeState = use(TimeFieldStateContext);
  const state = dateState ?? timeState;
  const paste = usePaste(segment);
  const onCopy = useEffectEvent((event: ClipboardEvent) => {
    const { clipboardData, defaultPrevented } = event;
    if (!state || !clipboardData || defaultPrevented || !isFilled(state)) {
      return;
    }
    const text = state.segments.map((part) => part.text).join('');
    clipboardData.setData('text/plain', withoutMarks(text));
    if (dateState?.value && isShown(dateState.value, dateState)) {
      clipboardData.setData(
        ownType,
        toISODate(dateState.value, dateState.granularity),
      );
    }
    event.preventDefault();
  });
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (!event.clipboardData || event.defaultPrevented) return;
    event.preventDefault();
    if (!state || state.isReadOnly || state.isDisabled) return;
    paste(event.clipboardData);
    // React Aria adds the next digit to one typed before the paste, unless the
    // segment is focused again.
    ref.current?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  });
  useEffect(() => {
    const element = ref.current;
    element?.addEventListener('copy', onCopy);
    element?.addEventListener('paste', onPaste);
    return () => {
      element?.removeEventListener('copy', onCopy);
      element?.removeEventListener('paste', onPaste);
    };
  }, [ref]);
}

function usePaste(segment: Segment) {
  const dateState = use(DateFieldStateContext);
  const timeState = use(TimeFieldStateContext);
  const hints = use(DateHintsContext);
  const { locale } = useLocale();
  const strings = useStrings('dateField', defaultStrings);
  const setDate = useSetDate(dateState, locale);
  return (data: DataTransfer) => {
    const text = data.getData('text/plain');
    const number = plainText(text);
    const isGregorian = dateState?.calendar.identifier === 'gregory';
    if (
      /^\d{1,4}$/u.test(number) &&
      isAllowed(Number(number), segment, isGregorian)
    ) {
      (dateState ?? timeState)?.setSegment(segment.type, Number(number));
      return;
    }
    const date =
      fromISODate(data.getData(ownType)) ??
      pastedDate(text, { ...hints, locale });
    if (dateState && date) setDate(date);
    else announce(strings.pasteError);
  };
}

// Sets a pasted date in one change, then reads it out once the field shows it.
// A date with a time still to fill is no value yet, so its parts are set one a
// render, since React Aria builds each on what the last one rendered.
function useSetDate(state: DateFieldState | null, locale: string) {
  const hints = use(DateHintsContext);
  const partsRef = useRef<['day' | 'era' | 'year', number | string][]>([]);
  const pasteRef = useRef<null | Paste>(null);
  useLayoutEffect(() => {
    if (!state || state.isReadOnly || state.isDisabled) {
      partsRef.current = [];
      pasteRef.current = null;
      return;
    }
    const [type, value] = partsRef.current.shift() ?? [];
    if (typeof value === 'string') state.setSegment('era', value);
    else if (type !== undefined && value !== undefined) {
      state.setSegment(type, value);
    } else if (pasteRef.current && isTaken(pasteRef.current, state)) {
      announce(spoken(state, locale, 'hour' in pasteRef.current.date));
      pasteRef.current = null;
    }
  });
  return (date: PastedDate) => {
    if (!state) return;
    const before = String(state.value);
    const hasTime =
      'hour' in date ||
      state.segments.every(
        ({ isPlaceholder, type }) => !isPlaceholder || dateTypes.has(type),
      );
    if (hasTime) {
      const value = dateValueOf(date, state, hints?.placeholderValue);
      partsRef.current = [];
      pasteRef.current = { before, date, value: String(value) };
      state.setValue(value);
      return;
    }
    const { day, era, month, year } = toCalendar(date, state.calendar);
    pasteRef.current = { before, date };
    partsRef.current = [
      ['day', day],
      ['year', year],
      ['era', era],
    ];
    state.setSegment('month', month);
  };
}

// React Aria wraps some segments in marks for the direction of the text.
function withoutMarks(text: string) {
  return text.replaceAll(/[\u{2066}-\u{2069}]/gu, '');
}
