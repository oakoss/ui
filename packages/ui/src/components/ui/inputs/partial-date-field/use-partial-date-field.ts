import {
  type Ref,
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  type TextFieldProps as AriaTextFieldProps,
  FormContext,
  LabelContext,
  useLocale,
  useSlottedContext,
} from 'react-aria-components';

import type { FieldMessages } from '#/components/ui/inputs/field';
import type { InputSize } from '#/components/ui/inputs/input';

import { useStrings } from '#/components/strings-provider';
import {
  requiredFields,
  useRequiredValue,
} from '#/components/ui/inputs/report-value-missing';
import {
  type ErrorTiming,
  fieldForm,
  useMissingOnSubmit,
} from '#/hooks/use-field-validation';
import {
  dateOf,
  type DateParts,
  formatPartialDate,
  isLater,
  type PartialDate,
  toEDTF,
} from '#/lib/partial-date';
import {
  type DateReading,
  readDate,
  type ReadDateOptions,
} from '#/lib/read-date';

import {
  defaultMessages,
  type PartialDateFieldMessages,
} from './partial-date-messages';

export type DateText = ReturnType<typeof useDateText>;

export type Limits = Pick<
  PartialDateFieldProps,
  'allowsUnreadText' | 'maxValue' | 'minPrecision' | 'minValue'
>;

export type PartialDateFieldProps = {
  // Keeps text that isn't a date, or could be several, with no error. The
  // value's date is null then.
  allowsUnreadText?: boolean | undefined;
  // The name the date is submitted under, as EDTF: `1902-03`, `XXXX-03-14`.
  // `name` submits the text.
  dateName?: string | undefined;
  defaultValue?: PartialDateValue | undefined;
  errorTiming?: ErrorTiming;
  // Compared with a date only as far as both are known.
  maxValue?: PartialDateLimit | undefined;
  messages?: Partial<PartialDateFieldMessages> | undefined;
  // The least that has to be known. A month and a day with no year are enough
  // when it's left out.
  minPrecision?: 'day' | 'month' | 'year' | undefined;
  minValue?: PartialDateLimit | undefined;
  onChange?: ((value: PartialDateValue) => void) | undefined;
  placeholder?: string | undefined;
  // Reads the text in place of `readDate`, for words of the app's own.
  read?:
    | ((text: string, options: ReadDateOptions) => PartialDateReading)
    | undefined;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
  size?: InputSize | undefined;
  value?: PartialDateValue | undefined;
} & FieldMessages &
  Omit<
    AriaTextFieldProps,
    | 'children'
    | 'defaultValue'
    | 'inputMode'
    | 'maxLength'
    | 'minLength'
    | 'onChange'
    | 'pattern'
    | 'type'
    | 'validate'
    | 'value'
  >;

// A year, with its month and day if they matter.
export type PartialDateLimit = { year: number } & PartialDate;

// What the app's own reader adds to a date's text wherever the field writes it,
// as in `About 1902`.
export type PartialDateReading = {
  label?: ((date: string) => string) | undefined;
} & DateReading;

// The text as typed, and the date it means, or null until that's settled. A date
// with no text shows as the field writes it.
export type PartialDateValue = { date: null | PartialDate; text: string };

export type PartProps = {
  field: DateText;
  isWrong: boolean;
  limits: Limits;
  text: PartialDateFieldMessages;
};

type DateTextOptions = {
  defaultValue: PartialDateValue;
  latestYear: number | undefined;
  locale: string;
  read: NonNullable<PartialDateFieldProps['read']>;
} & Pick<PartialDateFieldProps, 'onChange' | 'value'>;

type WholeDate = { day: number; month: number; year: number };

const blank: PartialDateValue = { date: null, text: '' };

export function exampleOf(
  field: DateText,
  limits: Limits,
  text: PartialDateFieldMessages,
): string {
  const { month, year } = exampleDate(limits);
  const whole = readableText(field, exampleDate(limits));
  if (limits.minPrecision === 'day') return text.exampleLabel(whole);
  const part = limits.minPrecision === 'month' ? { month, year } : { year };
  return text.exampleLabel(whole, readableText(field, part));
}

export function optionOf(
  { format, reading }: DateText,
  date: PartialDate,
): string {
  return format(date, reading.status === 'other-weekday');
}

// A button in the field, named by what it does and then the field's label.
export function useFieldButton(name: string) {
  const id = useId();
  const labelId = useSlottedContext(LabelContext)?.id;
  return {
    'aria-label': name,
    ...(labelId !== undefined && { 'aria-labelledby': `${id} ${labelId}` }),
    id,
  };
}

export function usePartialDateField({
  allowsUnreadText = false,
  defaultValue = blank,
  maxValue,
  messages,
  minPrecision,
  minValue,
  onChange,
  read = readDate,
  value,
  ...props
}: Omit<
  PartialDateFieldProps,
  'className' | 'dateName' | 'placeholder' | 'size'
>) {
  const { locale } = useLocale();
  const text = useStrings('partialDateField', defaultMessages, messages);
  const field = useDateText({
    defaultValue,
    latestYear: maxValue?.year,
    locale,
    onChange,
    read,
    value,
  });
  const limits = { allowsUnreadText, maxValue, minPrecision, minValue };
  const problem = problemOf(field, limits, text);
  const ref = useObjectRef(props.ref);
  const isAsked = problem !== undefined && isOpen(field);
  const isWaiting = useQuestion(ref, isAsked, props.validationBehavior);
  const required = useRequiredValue(requiredFields.partialDate, {
    ...props,
    onChange: field.type,
    ref,
    validate: () => (isWaiting ? undefined : problem),
  });
  useFormReset(required.fieldProps.ref, field.reset);
  useRecommit(required.fieldProps.ref, field.committed);
  return {
    fieldProps: {
      ...required.props,
      ...required.fieldProps,
      value: field.value.text,
    },
    messages: required.messages,
    parts: { field, isWrong: problem !== undefined, limits, text },
  };
}

// A whole date the limits allow.
function exampleDate({ maxValue, minValue }: Limits): WholeDate {
  const usual = { day: 14, month: 3, year: 1990 };
  const date =
    maxValue && isLater(usual, maxValue) ? starting(maxValue) : usual;
  return minValue && isLater(minValue, date) ? starting(minValue) : date;
}

function isOpen({ date, reading }: DateText): boolean {
  return date === null && 'dates' in reading;
}

function isPrecise(
  { day, month, year }: PartialDate,
  precision: Limits['minPrecision'],
): boolean {
  if (precision === undefined) return true;
  if (year === undefined) return false;
  if (precision === 'year') return true;
  return month !== undefined && (precision === 'month' || day !== undefined);
}

function isSameDate(one: null | PartialDate, other: null | PartialDate) {
  return (one && toEDTF(one)) === (other && toEDTF(other));
}

function known(reading: DateReading): null | PartialDate {
  return reading.status === 'read' ? reading.date : null;
}

function problemOf(
  field: DateText,
  limits: Limits,
  text: PartialDateFieldMessages,
): string | undefined {
  const { date, reading, value, write } = field;
  const { allowsUnreadText, maxValue, minPrecision, minValue } = limits;
  if (date === null) {
    if (allowsUnreadText === true || value.text === '') {
      return undefined;
    }
    if (reading.status === 'choice') return text.choiceMessage;
    if (reading.status === 'other-weekday') return text.weekdayMessage;
    if (reading.status === 'no-such-day') return text.noSuchDayMessage;
    return text.unreadMessage(readableText(field, exampleDate(limits)));
  }
  if (minPrecision !== undefined && !isPrecise(date, minPrecision)) {
    return text.precisionMessage(minPrecision);
  }
  if (maxValue && isLater(date, maxValue)) {
    return text.maxMessage(write(maxValue));
  }
  return minValue && isLater(minValue, date)
    ? text.minMessage(write(minValue))
    : undefined;
}

// The date as the locale writes it, if the field can read that back, as it can't
// in Vietnamese; else as EDTF.
function readableText({ readText, write }: DateText, date: DateParts): string {
  const known = dateOf(date);
  if (!known) return '';
  const text = write(known);
  return readText(text).status === 'read' ? text : toEDTF(known);
}

// The value as the field can show it: a date with no text gets some, and a date
// the calendar doesn't have, as a database can hold, is dropped.
function shownValue(
  { date, text }: PartialDateValue,
  locale: string,
): PartialDateValue {
  const known = date === null ? undefined : dateOf(date);
  if (!known) return { date: null, text };
  return {
    date: known,
    text: text === '' ? formatPartialDate(known, { locale }) : text,
  };
}

function starting({ day = 1, month = 1, year }: PartialDateLimit): WholeDate {
  return { day, month, year };
}

function useDateText({
  defaultValue,
  latestYear,
  locale,
  onChange,
  read,
  value: controlled,
}: DateTextOptions) {
  const [own, setOwn] = useState(defaultValue);
  const [committed, setCommitted] = useState<PartialDateValue>();
  const value = shownValue(controlled ?? own, locale);
  const initialRef = useRef(value);
  const { answerTo, typedRef } = useTyped(value);
  const set = (
    next: PartialDateValue,
    typed: null | PartialDateValue = null,
  ) => {
    typedRef.current = typed;
    setOwn(next);
    onChange?.(next);
  };
  const commit = (next: PartialDateValue) => {
    setCommitted({ ...next });
    set(next);
  };
  const readText = (typed: string) => read(typed, { latestYear, locale });
  const reading = readText(value.text);
  const format = (date: PartialDate, hasWeekday = false) =>
    (reading.label ?? String)(formatPartialDate(date, { hasWeekday, locale }));
  return {
    choose: (date: null | PartialDate) => commit({ date, text: value.text }),
    clear: () => commit(blank),
    committed,
    date: value.date ?? known(reading),
    format,
    // The app's label stays, as `About` does.
    pick: (date: PartialDate) => commit({ date, text: format(date) }),
    reading,
    readText,
    reset: () => set(initialRef.current),
    type: (typed: string) => {
      const text = typed.trim() === '' ? '' : typed;
      const next = { date: answerTo(text) ?? known(readText(text)), text };
      set(next, next);
    },
    typedRef,
    value,
    write: (date: PartialDate) => formatPartialDate(date, { locale }),
  };
}

function useFormReset(ref: RefObject<HTMLElement | null>, onReset: () => void) {
  const reset = useEffectEvent(onReset);
  useEffect(() => {
    const root = ref.current?.getRootNode() ?? document;
    const listen = (event: Event) => {
      if (ref.current && event.target === fieldForm(ref.current)) reset();
    };
    root.addEventListener('reset', listen);
    return () => root.removeEventListener('reset', listen);
  }, [ref]);
}

// Closing a phone's keyboard leaves the input, and so does pressing an answer.
// The question is on the page by then, so it's no error until the form is
// submitted. In native validation, where leaving commits the value, the event
// that says so is held back. Returns whether an aria error has to wait.
function useQuestion(
  ref: RefObject<HTMLElement | null>,
  isAsked: boolean,
  ownBehavior: PartialDateFieldProps['validationBehavior'],
): boolean {
  const form = useSlottedContext(FormContext);
  const isAria = (ownBehavior ?? form?.validationBehavior) === 'aria';
  const isHeld = useEffectEvent(
    ({ target }: Event) =>
      isAsked &&
      target instanceof HTMLInputElement &&
      target.ariaInvalid !== 'true',
  );
  useEffect(() => {
    const field = ref.current;
    const hold = (event: Event) => {
      if (isHeld(event)) event.stopPropagation();
    };
    field?.addEventListener('change', hold, { capture: true });
    return () => {
      field?.removeEventListener('change', hold, { capture: true });
    };
  }, [ref]);
  const isUnanswered = useMissingOnSubmit(ref, isAsked);
  return isAria && isAsked && !isUnanswered;
}

// React Aria's native validation judges a value as the input commits it, so a
// button that changes the value commits it again, or an error it fixed would
// stay. With no date and no error yet, it waits for the input to be left.
// `committed` is a new object each time, so clearing twice commits twice.
function useRecommit(
  ref: RefObject<HTMLElement | null>,
  committed: PartialDateValue | undefined,
) {
  useLayoutEffect(() => {
    const input = ref.current?.querySelector('input:not([type=hidden])');
    if (!committed || !input) return;
    if (committed.date === null && input.ariaInvalid !== 'true') return;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [committed, ref]);
}

// The last value typed, and the last that wasn't: one the app set, or a date
// chosen or picked. Typing that one's text again brings back its date.
function useTyped(value: PartialDateValue) {
  const answeredRef = useRef(value);
  const typedRef = useRef<null | PartialDateValue>(null);
  useEffect(() => {
    const typed = typedRef.current;
    const isTyped =
      typed !== null &&
      typed.text === value.text &&
      isSameDate(typed.date, value.date);
    if (!isTyped) answeredRef.current = value;
  });
  const answerTo = (text: string) =>
    answeredRef.current.text === text ? answeredRef.current.date : null;
  return { answerTo, typedRef };
}
