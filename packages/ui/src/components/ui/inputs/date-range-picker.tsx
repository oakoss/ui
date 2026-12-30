import { type Ref, use } from 'react';
import {
  DateRangePicker as AriaDateRangePicker,
  type DateRangePickerProps as AriaDateRangePickerProps,
  DateRangePickerStateContext,
  type DateValue,
} from 'react-aria-components';

import type { Shortcut } from '#/components/ui/inputs/field';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import { useStrings } from '#/components/strings-provider';
import { RangeCalendar } from '#/components/ui/inputs/calendar';
import {
  DateHintsContext,
  DateInput,
  dateScrollStyles,
  type GranularityOf,
  hintsOf,
} from '#/components/ui/inputs/date-field';
import {
  DatePickerContent,
  DatePickerGroup,
  type DatePickerLayoutProps,
} from '#/components/ui/inputs/date-picker';
import {
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  missingFields,
  useValueMissing,
  withReport,
} from '#/components/ui/inputs/report-value-missing';
import { TimeField } from '#/components/ui/inputs/time-field';
import { cn, cx, defined } from '#/lib/cx';

export type DateRangePickerLayoutProps = {
  // Name the time fields the popover adds when granularity includes a time.
  endTimeLabel?: string;
  startTimeLabel?: string;
} & Omit<DatePickerLayoutProps, 'timeLabel'>;

export type DateRangePickerProps<T extends DateValue = DateValue> = {
  errorTiming?: ErrorTiming;
  granularity?: GranularityOf<T> | undefined;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaDateRangePickerProps<T>, 'children' | 'granularity'> &
  Shortcut<DateRangePickerLayoutProps>;

const defaultStrings = {
  endTimeLabel: 'End time',
  startTimeLabel: 'Start time',
};

declare global {
  interface OakossUiStrings {
    dateRangePicker: typeof defaultStrings;
  }
}

// React Aria names the segments "Start Date" and "End Date".
export function DateRangeInput({ className }: { className?: string }) {
  return (
    <div
      className={cn(dateScrollStyles(), className)}
      data-slot="date-range-input"
    >
      <DateInput className="flex-none overflow-visible px-0" slot="start" />
      <span
        aria-hidden
        className="content-center self-stretch px-1 text-muted-foreground"
      >
        –
      </span>
      <DateInput
        className="flex-none overflow-visible px-0 *:after:hidden"
        slot="end"
      />
    </div>
  );
}

export function DateRangePicker<T extends DateValue = DateValue>({
  calendarProps,
  children,
  className,
  endTimeLabel,
  granularity,
  size,
  startTimeLabel,
  ...rest
}: DateRangePickerProps<T>) {
  const strings = useStrings('dateRangePicker', defaultStrings);
  const kind = missingFields.dateRangePicker;
  const { props, ...missing } = useValueMissing(kind, rest);
  const { decorations, fieldProps, layout } = useFieldShortcut(
    missing.messages,
    props,
  );
  const labels = {
    endLabel: endTimeLabel ?? strings.endTimeLabel,
    startLabel: startTimeLabel ?? strings.startTimeLabel,
  };
  return (
    <DateHintsContext value={hintsOf(props)}>
      <AriaDateRangePicker<T>
        {...fieldProps}
        {...defined({ granularity })}
        className={cx('flex flex-col gap-2', className)}
        data-slot="date-range-picker"
        ref={missing.fieldRef}
      >
        {({ isDisabled, isReadOnly, isRequired }) =>
          children === undefined
            ? withReport(
                layout(
                  <DateRangePickerFields
                    calendarProps={calendarProps}
                    decorations={decorations}
                    size={size}
                    time={{ ...props, ...labels, isDisabled, isReadOnly }}
                  />,
                )({ isRequired }),
                missing.report,
              )
            : missing.layout(children)
        }
      </AriaDateRangePicker>
    </DateHintsContext>
  );
}

// The start and end times of a date and time range, for the popover. They
// render only when the picker's granularity includes a time. A cleared time
// leaves the range's as it was, since a date and time value always has one.
export function DateRangePickerTime({
  endLabel,
  placeholderValue,
  startLabel,
  ...props
}: { endLabel: string; startLabel: string } & Pick<
  AriaDateRangePickerProps<DateValue>,
  | 'hideTimeZone'
  | 'hourCycle'
  | 'isDisabled'
  | 'isReadOnly'
  | 'placeholderValue'
>) {
  const state = use(DateRangePickerStateContext);
  if (state?.hasTime !== true) return null;
  const { granularity, timeRange } = state;
  const time = {
    ...props,
    ...defined({
      granularity: granularity === 'day' ? undefined : granularity,
      placeholderValue:
        placeholderValue && 'hour' in placeholderValue
          ? placeholderValue
          : undefined,
    }),
  };
  return (
    <div className="flex flex-wrap gap-3" data-slot="date-range-picker-time">
      <TimeField
        {...time}
        className="flex-1"
        label={startLabel}
        onChange={(value) => {
          if (value !== null) state.setTime('start', value);
        }}
        value={timeRange?.start ?? null}
      />
      <TimeField
        {...time}
        className="flex-1"
        label={endLabel}
        onChange={(value) => {
          if (value !== null) state.setTime('end', value);
        }}
        value={timeRange?.end ?? null}
      />
    </div>
  );
}

function DateRangePickerFields({
  calendarProps,
  decorations,
  size,
  time: {
    endLabel,
    hideTimeZone,
    hourCycle,
    isDisabled,
    isReadOnly,
    placeholderValue,
    startLabel,
  },
}: {
  calendarProps: DateRangePickerLayoutProps['calendarProps'];
  decorations: InputGroupSlots;
  size: DateRangePickerLayoutProps['size'];
  time: Parameters<typeof DateRangePickerTime>[0];
}) {
  return (
    <>
      <DatePickerGroup size={size} {...decorations}>
        <DateRangeInput />
      </DatePickerGroup>
      <DatePickerContent>
        <RangeCalendar {...calendarProps} />
        <DateRangePickerTime
          {...defined({
            hideTimeZone,
            hourCycle,
            isDisabled,
            isReadOnly,
            placeholderValue,
          })}
          endLabel={endLabel}
          startLabel={startLabel}
        />
      </DatePickerContent>
    </>
  );
}
