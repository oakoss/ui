import { Time } from '@internationalized/date';
import {
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  DatePicker as AriaDatePicker,
  type DatePickerProps as AriaDatePickerProps,
  ButtonContext,
  CalendarContext,
  DatePickerStateContext,
  DateRangePickerStateContext,
  type DateValue,
  GroupContext,
  LabelContext,
  OverlayTriggerStateContext,
  Provider,
  RangeCalendarContext,
  type TimeValue,
  useSlottedContext,
} from 'react-aria-components';

import type { Shortcut } from '#/components/ui/inputs/field';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { buttonStyles, HeldButton } from '#/components/ui/inputs/button';
import {
  Calendar,
  type CalendarGridProps,
  MaxMonthsContext,
} from '#/components/ui/inputs/calendar';
import {
  type DateFieldGroupProps,
  type DateFieldLayoutProps,
  DateHintsContext,
  DateInput,
  type GranularityOf,
  hintsOf,
} from '#/components/ui/inputs/date-field';
import {
  InputGroup,
  InputGroupAddon,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  missingFields,
  useValueMissing,
  withReport,
} from '#/components/ui/inputs/report-value-missing';
import { TimeField } from '#/components/ui/inputs/time-field';
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '#/components/ui/overlays/drawer';
import { Popover, type PopoverProps } from '#/components/ui/overlays/popover';
import { useCloseWhenDisabled } from '#/hooks/use-held-focus';
import { useMediaQuery } from '#/hooks/use-media-query';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export type DatePickerCalendarProps = {
  cellDetail?: CalendarGridProps['cellDetail'];
  footer?: ReactNode;
  heading?: ReactNode;
  isLoading?: boolean;
  loadingLabel?: string;
  renderCell?: CalendarGridProps['renderCell'];
  visibleMonths?: number;
};

// `title` shows above the calendar in the drawer, which covers the field.
export type DatePickerContentProps = { title?: ReactNode } & Omit<
  PopoverProps,
  'defaultOpen' | 'isOpen' | 'onOpenChange'
>;

export type DatePickerLayoutProps = {
  calendarProps?: DatePickerCalendarProps;
  // Names the time field the popover adds when granularity includes a time.
  timeLabel?: string;
} & DateFieldLayoutProps;

export type DatePickerProps<T extends DateValue = DateValue> = {
  errorTiming?: ErrorTiming;
  granularity?: GranularityOf<T> | undefined;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaDatePickerProps<T>, 'children' | 'granularity'> &
  Shortcut<DatePickerLayoutProps>;

const defaultStrings = { doneLabel: 'Done', timeLabel: 'Time' };

declare global {
  interface OakossUiStrings {
    datePicker: typeof defaultStrings;
  }
}

// A touch screen too narrow for the calendar's popover, or too short for it
// above or below a field in the middle, as an unfolded phone is.
const phoneQuery =
  '(pointer: coarse) and ((width < 40rem) or (height < 62rem))';

// The days share the drawer's width, and are shorter on a phone on its side.
// Where it's wide, the time sits beside the calendar, so neither needs a scroll.
const drawerCalendar = cn(
  'flex flex-col gap-4 *:data-[slot=calendar]:mx-auto *:data-[slot=calendar]:w-full *:data-[slot=calendar]:max-w-2xl',
  'sm:has-[>[data-slot=time-field],>[data-slot=date-range-picker-time]]:flex-row sm:has-[>[data-slot=time-field],>[data-slot=date-range-picker-time]]:gap-8',
  'sm:*:data-[slot=date-range-picker-time]:w-56 sm:*:data-[slot=date-range-picker-time]:shrink-0 sm:*:data-[slot=time-field]:w-56 sm:*:data-[slot=time-field]:shrink-0',
  '[&_[data-slot=calendar-cell]]:w-full [&_[data-slot=calendar-grid]]:w-full [&_[data-slot=calendar-grid]]:table-fixed [&_[data-slot=calendar-month]]:flex-1',
  '[@media(max-height:25rem)]:[&_[data-slot=calendar-cell]]:h-9',
);

const neverChanges = () => () => null;

const triggerStyles = buttonStyles({
  size: 'icon-sm',
  targetSize: false,
  variant: 'ghost',
});

export function DatePicker<T extends DateValue = DateValue>({
  calendarProps,
  children,
  className,
  granularity,
  size,
  timeLabel,
  ...rest
}: DatePickerProps<T>) {
  const strings = useStrings('datePicker', defaultStrings);
  const label = timeLabel ?? strings.timeLabel;
  const closing = useClosing(rest.shouldCloseOnSelect);
  const { props, ...missing } = useValueMissing(missingFields.datePicker, rest);
  const { decorations, fieldProps, layout } = useFieldShortcut(
    missing.messages,
    props,
  );
  return (
    <DateHintsContext value={hintsOf(props)}>
      <AriaDatePicker<T>
        {...fieldProps}
        {...defined({ granularity })}
        className={cx('flex flex-col gap-2', className)}
        data-slot="date-picker"
        ref={missing.fieldRef}
        shouldCloseOnSelect={closing.shouldCloseOnSelect}
      >
        {({ isDisabled, isReadOnly, isRequired }) => (
          <>
            <SavePickedDay {...props} hasTimeRef={closing.hasTimeRef} />
            {children === undefined
              ? withReport(
                  layout(
                    <DatePickerFields
                      calendarProps={calendarProps}
                      decorations={decorations}
                      size={size}
                      time={{ ...props, isDisabled, isReadOnly, label }}
                      title={rest.label}
                    />,
                  )({ isRequired }),
                  missing.report,
                )
              : missing.layout(children)}
          </>
        )}
      </AriaDatePicker>
    </DateHintsContext>
  );
}

// The calendar's popover, under the whole input, or a drawer on a phone, where
// `className` and the placement props don't apply. React Aria names both after
// the field.
export function DatePickerContent({
  className,
  placement = 'bottom start',
  title,
  ...props
}: DatePickerContentProps) {
  const isDrawer = useIsDrawer();
  const isDisabled = useSlottedContext(ButtonContext)?.isDisabled === true;
  return isDrawer ? (
    <PickerDrawer {...props} title={title} />
  ) : (
    <Popover
      closesAtOnce={isDisabled}
      {...props}
      className={cn('w-auto', className)}
      placement={placement}
    />
  );
}

// The picker's named group: its input, decorations and the trigger last.
// Decorations reset the button context, which belongs to the trigger.
export function DatePickerGroup({
  children,
  end,
  size,
  start,
}: DateFieldGroupProps) {
  return (
    <InputGroup size={size}>
      {isEmptyNode(start) ? null : (
        <InputGroupAddon align="inline-start">
          <ButtonContext value={null}>{start}</ButtonContext>
        </InputGroupAddon>
      )}
      {children}
      <InputGroupAddon align="inline-end">
        {isEmptyNode(end) ? null : (
          <ButtonContext value={null}>{end}</ButtonContext>
        )}
        <DatePickerTrigger />
      </InputGroupAddon>
    </InputGroup>
  );
}

// The time of a date and time value, for the popover. It renders only when
// the picker's granularity includes a time. A zoned placeholder keeps a time
// typed before the date in its time zone. A cleared time leaves the picker's
// time as it was, since a date and time value always has one.
export function DatePickerTime({
  placeholderValue,
  ...props
}: { label: string } & Pick<
  AriaDatePickerProps<DateValue>,
  | 'hideTimeZone'
  | 'hourCycle'
  | 'isDisabled'
  | 'isReadOnly'
  | 'placeholderValue'
>) {
  const state = use(DatePickerStateContext);
  const shared = useLocks(props);
  if (state?.hasTime !== true) return null;
  const { granularity } = state;
  const placeholderTime =
    placeholderValue && 'hour' in placeholderValue
      ? placeholderValue
      : undefined;
  return (
    <TimeField
      {...shared}
      {...defined({
        granularity: granularity === 'day' ? undefined : granularity,
        placeholderValue: placeholderTime,
      })}
      onChange={(value) => {
        if (value !== null) state.setTimeValue(value);
      }}
      value={state.timeValue}
    />
  );
}

// React Aria names the button ("Calendar"), translated, and keeps it pressed
// while the popover is open, which would hold Button's pressed look.
export function DatePickerTrigger({ className }: { className?: string }) {
  const picker = use(OverlayTriggerStateContext);
  useCloseWhenDisabled(
    useSlottedContext(ButtonContext)?.isDisabled === true,
    picker?.isOpen === true,
    () => picker?.close(),
  );
  return (
    <HeldButton
      className={cn(
        triggerStyles,
        'pressed:from-transparent pressed:to-transparent',
        className,
      )}
      data-slot="date-picker-trigger"
    >
      <Icon.Calendar aria-hidden />
    </HeldButton>
  );
}

export function timeFor(value: DateValue | null | undefined): TimeValue {
  return value && 'hour' in value ? value : new Time();
}

// Whether picking a day closes the picker: not while there's a time to set,
// which only React Aria's state knows.
export function useClosing(prop: (() => boolean) | boolean | undefined) {
  const hasTimeRef = useRef(false);
  return {
    hasTimeRef,
    shouldCloseOnSelect: prop ?? (() => !hasTimeRef.current),
  };
}

// A time field's props, disabled or read-only as its picker is unless they say
// otherwise. React Aria tells only the calendar.
export function useLocks<T extends object>(props: T) {
  const calendar = useSlottedContext(CalendarContext);
  const range = useSlottedContext(RangeCalendarContext);
  const { isDisabled, isReadOnly } = calendar ?? range ?? {};
  return { ...defined({ isDisabled, isReadOnly }), ...props };
}

function DatePickerFields({
  calendarProps,
  decorations,
  size,
  time: {
    hideTimeZone,
    hourCycle,
    isDisabled,
    isReadOnly,
    label,
    placeholderValue,
  },
  title,
}: {
  calendarProps: DatePickerCalendarProps | undefined;
  decorations: InputGroupSlots;
  size: DateFieldLayoutProps['size'];
  time: Parameters<typeof DatePickerTime>[0];
  title: ReactNode;
}) {
  return (
    <>
      <DatePickerGroup size={size} {...decorations}>
        <DateInput />
      </DatePickerGroup>
      <DatePickerContent title={title}>
        <Calendar {...calendarProps} />
        <DatePickerTime
          {...defined({
            hideTimeZone,
            hourCycle,
            isDisabled,
            isReadOnly,
            placeholderValue,
          })}
          label={label}
        />
      </DatePickerContent>
    </>
  );
}

function PickerDrawer({
  'aria-describedby': describedBy,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  children,
  title,
}: DatePickerContentProps) {
  const strings = useStrings('datePicker', defaultStrings);
  const range = use(DateRangePickerStateContext);
  const state = use(DatePickerStateContext) ?? range;
  return (
    // The field's own slots, which React Aria clears only for a popover.
    <Provider
      values={[
        [GroupContext, null],
        [LabelContext, null],
      ]}
    >
      <Drawer
        className="mx-auto max-w-5xl"
        {...defined({
          'aria-describedby': describedBy,
          'aria-label': label,
          'aria-labelledby': labelledBy,
        })}
      >
        {isEmptyNode(title) ? null : (
          <DrawerHeader className="pe-10">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
        )}
        <DrawerBody
          // With no title, the calendar's own buttons would sit under the X.
          className={cn(drawerCalendar, isEmptyNode(title) && 'pt-8')}
        >
          <MaxMonthsContext value={1}>{children}</MaxMonthsContext>
        </DrawerBody>
        {state?.hasTime === true ? (
          <DrawerFooter>
            <DrawerClose intent="primary" variant="solid">
              {strings.doneLabel}
            </DrawerClose>
          </DrawerFooter>
        ) : null}
      </Drawer>
    </Provider>
  );
}

// React Stately keeps a day picked before its time to itself until there's a
// time, and loses it if the app closes the picker. This saves it at once, with
// the time React Stately would give it.
function SavePickedDay({
  defaultValue,
  hasTimeRef,
  placeholderValue,
}: {
  defaultValue?: DateValue | null | undefined;
  hasTimeRef: RefObject<boolean>;
  placeholderValue?: DateValue | null | undefined;
}) {
  const state = use(DatePickerStateContext);
  useLayoutEffect(() => {
    if (!state) return;
    hasTimeRef.current = state.hasTime;
    if (state.hasTime && !state.value && state.dateValue && !state.timeValue) {
      state.setTimeValue(timeFor(defaultValue ?? placeholderValue));
    }
  });
  return null;
}

// Keeps the surface the calendar opened in while it's open, so turning or
// unfolding a phone doesn't lose what's in it. A server can't tell a phone, so
// a picker it rendered open settles once hydrated.
function useIsDrawer() {
  const isOpen = use(OverlayTriggerStateContext)?.isOpen === true;
  const isPhone = useMediaQuery(phoneQuery);
  const isSSR = useSyncExternalStore(
    neverChanges,
    () => false,
    () => true,
  );
  const [shown, setShown] = useState({ isDrawer: isPhone, isSSR });
  if (shown.isSSR !== isSSR || (!isOpen && shown.isDrawer !== isPhone)) {
    setShown({ isDrawer: isPhone, isSSR });
  }
  return shown.isDrawer;
}
