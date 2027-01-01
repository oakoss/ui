import {
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useLayoutEffect,
} from 'react';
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
  timeFor,
  useClosing,
  useLocks,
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
  const { props, ...missing } = useValueMissing(
    missingFields.dateRangePicker,
    rest,
  );
  const field = useFieldShortcut(missing.messages, props);
  const labels = useTimeLabels(startTimeLabel, endTimeLabel);
  const closing = useClosing(rest.shouldCloseOnSelect);
  return (
    <DateHintsContext value={hintsOf(props)}>
      <AriaDateRangePicker<T>
        {...field.fieldProps}
        {...defined({ granularity })}
        className={cx('flex flex-col gap-2', className)}
        data-slot="date-range-picker"
        ref={missing.fieldRef}
        shouldCloseOnSelect={closing.shouldCloseOnSelect}
      >
        {({ isDisabled, isReadOnly, isRequired }) => (
          <>
            <SavePickedDays {...props} hasTimeRef={closing.hasTimeRef} />
            {children === undefined
              ? withReport(
                  field.layout(
                    <DateRangePickerFields
                      calendarProps={calendarProps}
                      decorations={field.decorations}
                      size={size}
                      time={{ ...props, ...labels, isDisabled, isReadOnly }}
                      title={rest.label}
                    />,
                  )({ isRequired }),
                  missing.report,
                )
              : missing.layout(children)}
          </>
        )}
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
  const shared = useLocks(props);
  if (state?.hasTime !== true) return null;
  const { granularity, timeRange } = state;
  const time = {
    ...shared,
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
  title,
}: {
  calendarProps: DateRangePickerLayoutProps['calendarProps'];
  decorations: InputGroupSlots;
  size: DateRangePickerLayoutProps['size'];
  time: Parameters<typeof DateRangePickerTime>[0];
  title: ReactNode;
}) {
  return (
    <>
      <DatePickerGroup size={size} {...decorations}>
        <DateRangeInput />
      </DatePickerGroup>
      <DatePickerContent title={title}>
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

// As DatePicker's SavePickedDay, once both days are picked.
function SavePickedDays({
  hasTimeRef,
  placeholderValue,
}: {
  hasTimeRef: RefObject<boolean>;
  placeholderValue?: DateValue | null | undefined;
}) {
  const state = use(DateRangePickerStateContext);
  useLayoutEffect(() => {
    if (!state) return;
    hasTimeRef.current = state.hasTime;
    const { dateRange, timeRange, value } = state;
    const isSaved = value.start !== null && value.end !== null;
    if (!isSaved && state.hasTime && dateRange?.start && dateRange.end) {
      state.setTimeRange({
        end: timeRange?.end ?? timeFor(placeholderValue),
        start: timeRange?.start ?? timeFor(placeholderValue),
      });
    }
  });
  return null;
}

function useTimeLabels(start: string | undefined, end: string | undefined) {
  const strings = useStrings('dateRangePicker', defaultStrings);
  return {
    endLabel: end ?? strings.endTimeLabel,
    startLabel: start ?? strings.startTimeLabel,
  };
}
