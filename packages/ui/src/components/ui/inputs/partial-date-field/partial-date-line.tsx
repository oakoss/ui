import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
} from 'react';

import type { PartialDate } from '#/lib/partial-date';
import type { DateReading } from '#/lib/read-date';

import * as Icon from '#/components/icons';
import { Button } from '#/components/ui/inputs/button';
import { announce } from '#/lib/announce';
import { cn } from '#/lib/cx';

import type { PartialDateFieldMessages } from './partial-date-messages';

import {
  type DateText,
  optionOf,
  type PartProps,
} from './use-partial-date-field';

// How long typing has to stop before the date understood is announced.
const pause = 800;
const lineStyles = 'flex flex-wrap items-center gap-2 text-sm';

// What the text was read as, or the dates it could be, to choose from.
export function DateLine({
  field,
  isLocked,
  isWrong,
  limits,
  text,
}: { isLocked: boolean } & PartProps) {
  const line = lineOf(field, text, limits.allowsUnreadText === true);
  useAnnouncedPause(field, line);
  const isQuestion = field.date === null && 'dates' in field.reading;
  if (line === '' || (isQuestion && isLocked)) return null;
  const check =
    isWrong || field.date === null ? null : (
      <Icon.Check aria-hidden className="size-4 text-success-text" />
    );
  if (!('dates' in field.reading)) {
    return (
      <div className={cn(lineStyles)} data-slot="partial-date-line">
        {check}
        {line}
      </div>
    );
  }
  return (
    <DateChoice check={check} field={field} isLocked={isLocked} text={text} />
  );
}

function answersOf(field: DateText, text: PartialDateFieldMessages) {
  const { date, reading } = field;
  if (date !== null) return [{ answer: null, label: text.changeLabel }];
  const dates = 'dates' in reading ? reading.dates : [];
  return dates.map((one) => ({ answer: one, label: optionOf(field, one) }));
}

// The dates as buttons, and once one is chosen, the way back to them.
function DateChoice({
  check,
  field,
  isLocked,
  text,
}: { check: ReactNode; isLocked: boolean } & Pick<
  PartProps,
  'field' | 'text'
>) {
  const { date, format, reading } = field;
  const { press, ref } = useAnswer(field);
  const questionId = useId();
  return (
    <div
      aria-labelledby={questionId}
      className={cn(lineStyles, 'outline-none')}
      data-slot="partial-date-line"
      ref={ref}
      role="group"
      tabIndex={-1}
    >
      {check}
      <span id={questionId}>
        {date === null ? questionOf(reading, text) : format(date)}
      </span>
      {/* The dates wrap to their own line together, not one at a time. */}
      {isLocked ? null : (
        <span className="flex flex-wrap gap-2">
          {answersOf(field, text).map(({ answer, label }) => (
            <Button
              className="max-w-full whitespace-normal"
              key={label}
              onPress={() => press(answer)}
              size="sm"
              variant={answer === null ? 'ghost' : 'outline'}
            >
              {label}
            </Button>
          ))}
        </span>
      )}
    </div>
  );
}

// The reading in words, with every date it could be, or '' with nothing to say.
function lineOf(
  field: DateText,
  text: PartialDateFieldMessages,
  isKept: boolean,
): string {
  const { date, format, reading } = field;
  if (date !== null) return format(date);
  if ('dates' in reading) {
    const dates = reading.dates.map((one) => optionOf(field, one));
    return [questionOf(reading, text), ...dates].join(' ');
  }
  return isKept && reading.status !== 'empty' ? text.unreadLabel : '';
}

function questionOf(
  { status }: DateReading,
  text: PartialDateFieldMessages,
): string {
  return status === 'other-weekday' ? text.weekdayLabel : text.choiceLabel;
}

// Says what was understood once typing stops, not at each letter. Text the app
// set, or a date picked, was never typed.
function useAnnouncedPause({ typedRef, value }: DateText, line: string) {
  const { text } = value;
  const say = useEffectEvent(() => {
    // A reset goes through the input first, as typing does.
    if (typedRef.current !== null) announce(line);
  });
  useEffect(() => {
    const isTyped = typedRef.current?.text === text;
    const timer = isTyped ? setTimeout(() => say(), pause) : undefined;
    return () => clearTimeout(timer);
  }, [text, typedRef]);
}

// The button pressed is about to go. Focus waits on the group, so it never
// leaves the field, then moves to the next button.
function useAnswer({ choose, date }: DateText) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const group = ref.current;
    if (group?.matches(':focus') === true) {
      group.querySelector('button')?.focus();
    }
  }, [date]);
  const press = (answer: null | PartialDate) => {
    ref.current?.focus();
    choose(answer);
  };
  return { press, ref };
}
