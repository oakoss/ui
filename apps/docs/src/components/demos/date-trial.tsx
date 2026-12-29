import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Calendar } from '@oakoss/ui/components/ui/inputs/calendar';
import { CalendarMonthYearSelect } from '@oakoss/ui/components/ui/inputs/calendar-month-year-select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Popover,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import { announce } from '@oakoss/ui/lib/announce';
import {
  type DateReading,
  formatPartialDate,
  type PartialDate,
  readDate,
  toEDTF,
} from '@oakoss/ui/lib/partial-date';
import { useEffect, useEffectEvent, useState } from 'react';

import { DateTrialSaved } from '#/components/demos/date-trial-boxes';

const locale = 'en-US';
const pause = 800;

export function DateTrialText() {
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<PartialDate>();
  const [hasLeft, setHasLeft] = useState(false);
  const reading: DateReading =
    chosen === undefined
      ? readDate(text, { locale })
      : { date: chosen, status: 'read' };
  const problem = problemOf(reading);
  const type = (value: string) => {
    setText(value);
    setChosen(undefined);
    setHasLeft(false);
  };
  useAnnouncedPause(text, messageOf(reading));
  return (
    <div className="not-prose w-full max-w-sm">
      <TextField
        description="For example, 14 Mar 1902, or just 1902"
        end={
          <CalendarButton
            onPick={(date) => type(formatPartialDate(date, { locale }))}
            reading={reading}
          />
        }
        errorMessage={hasLeft ? problem : undefined}
        isInvalid={hasLeft && problem !== undefined}
        label="Date of birth"
        onBlur={() => setHasLeft(true)}
        onChange={type}
        validationBehavior="aria"
        value={text}
      />
      <div className="mt-2 flex min-h-9 flex-wrap items-center gap-2 text-sm">
        <Understood
          onChange={() => setChosen(undefined)}
          onChoose={setChosen}
          reading={reading}
          wasChosen={chosen !== undefined}
        />
      </div>
      <DateTrialSaved
        date={reading.status === 'read' ? toEDTF(reading.date) : 'not yet'}
        text={text}
      />
    </div>
  );
}

function CalendarButton({
  onPick,
  reading,
}: {
  onPick: (date: PartialDate) => void;
  reading: DateReading;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [focused, setFocused] = useState(() => today(getLocalTimeZone()));
  const pick = (date: PartialDate) => {
    onPick(date);
    setIsOpen(false);
  };
  return (
    <PopoverTrigger
      isOpen={isOpen}
      onOpenChange={(willOpen) => {
        const typed = typedDate(reading);
        if (willOpen && typed) setFocused(typed);
        setIsOpen(willOpen);
      }}
    >
      <Button aria-label="Calendar" size="icon-sm" variant="ghost">
        <Icon.Calendar aria-hidden />
      </Button>
      <Popover className="w-auto" placement="bottom end">
        <StopEarly focused={focused} onPick={pick} />
        <Calendar
          aria-label="Date of birth"
          focusedValue={focused}
          heading={<CalendarMonthYearSelect visibleYears={400} />}
          maxValue={today(getLocalTimeZone())}
          minValue={new CalendarDate(1600, 1, 1)}
          onChange={({ day, month: pickedMonth, year: pickedYear }) =>
            pick({ day, month: pickedMonth, year: pickedYear })
          }
          onFocusChange={(date) =>
            setFocused(new CalendarDate(date.year, date.month, date.day))
          }
          value={null}
        />
      </Popover>
    </PopoverTrigger>
  );
}

// The button that was pressed is gone, and the box would open the keyboard.
function focusOnMount(button: HTMLButtonElement | null) {
  if (button) button.focus();
}

function messageOf(reading: DateReading): string {
  if (reading.status === 'read') {
    return formatPartialDate(reading.date, { locale });
  }
  if (reading.status === 'choice') {
    const dates = reading.dates.map((date) =>
      formatPartialDate(date, { locale }),
    );
    return `Which date? ${dates.join(', or ')}`;
  }
  return '';
}

function problemOf(reading: DateReading): string | undefined {
  if (reading.status === 'no-such-day') {
    return 'That month doesn’t have that day. Check the day.';
  }
  return reading.status === 'unreadable'
    ? 'We can’t read this as a date. Try 14 Mar 1902, or just 1902.'
    : undefined;
}

function StopEarly({
  focused: { month, year },
  onPick,
}: {
  focused: CalendarDate;
  onPick: (date: PartialDate) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-2 border-b pb-3">
      <Button onPress={() => onPick({ year })} size="sm" variant="outline">
        Only {formatPartialDate({ year }, { locale })}
      </Button>
      <Button
        onPress={() => onPick({ month, year })}
        size="sm"
        variant="outline"
      >
        Only {formatPartialDate({ month, year }, { locale })}
      </Button>
    </div>
  );
}

// Where the calendar opens: the date typed, as far as it's known.
function typedDate(reading: DateReading): CalendarDate | undefined {
  const date =
    reading.status === 'choice'
      ? reading.dates[0]
      : reading.status === 'read'
        ? reading.date
        : undefined;
  if (date === undefined) return undefined;
  const thisYear = today(getLocalTimeZone()).year;
  return new CalendarDate(
    Math.min(Math.max(date.year ?? thisYear, 1600), thisYear),
    date.month ?? 1,
    date.day ?? 1,
  );
}

function Understood({
  onChange,
  onChoose,
  reading,
  wasChosen,
}: {
  onChange: () => void;
  onChoose: (date: PartialDate) => void;
  reading: DateReading;
  wasChosen: boolean;
}) {
  if (reading.status === 'read') {
    return (
      <>
        <Icon.Check aria-hidden className="size-4 text-success-text" />
        <span>{messageOf(reading)}</span>
        {wasChosen ? (
          <Button
            onPress={onChange}
            ref={focusOnMount}
            size="sm"
            variant="ghost"
          >
            Change
          </Button>
        ) : null}
      </>
    );
  }
  if (reading.status !== 'choice') return null;
  return (
    <>
      <span>Which date?</span>
      {reading.dates.map((date) => (
        <Button
          key={toEDTF(date)}
          onPress={() => onChoose(date)}
          size="sm"
          variant="outline"
        >
          {formatPartialDate(date, { locale })}
        </Button>
      ))}
    </>
  );
}

// Says what was understood once typing pauses, not at each letter.
function useAnnouncedPause(text: string, message: string) {
  const say = useEffectEvent(() => {
    if (message !== '') announce(message);
  });
  useEffect(() => {
    const timer = text === '' ? 0 : setTimeout(say, pause);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
}
