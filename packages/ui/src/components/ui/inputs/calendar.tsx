import {
  type ComponentProps,
  type ContextType,
  createContext,
  type ReactNode,
  use,
} from 'react';
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell as AriaCalendarCell,
  type CalendarCellProps as AriaCalendarCellProps,
  CalendarGrid as AriaCalendarGrid,
  CalendarGridBody as AriaCalendarGridBody,
  CalendarGridHeader as AriaCalendarGridHeader,
  CalendarHeaderCell as AriaCalendarHeaderCell,
  CalendarHeading as AriaCalendarHeading,
  type CalendarHeadingProps as AriaCalendarHeadingProps,
  type CalendarProps as AriaCalendarProps,
  RangeCalendar as AriaRangeCalendar,
  type RangeCalendarProps as AriaRangeCalendarProps,
  ButtonContext,
  type CalendarCellRenderProps,
  type DateValue,
  DEFAULT_SLOT,
  RangeCalendarContext,
  RangeCalendarStateContext,
  Text,
  useSlottedContext,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import * as Icon from '#/components/icons';
import { Spinner } from '#/components/ui/feedback/spinner';
import { buttonStyles } from '#/components/ui/inputs/button';
import { cn, cx } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export type CalendarHeaderProps = {
  children?: ReactNode;
  hasNext?: boolean;
  hasPrevious?: boolean;
};

export type CalendarProps<
  T extends DateValue,
  M extends 'multiple' | 'single' = 'single',
> = Omit<AriaCalendarProps<T, M>, 'children' | 'visibleDuration'> &
  Shortcut<LayoutProps> &
  VisibleMonths;

export type RangeCalendarProps<T extends DateValue> = Omit<
  AriaRangeCalendarProps<T>,
  'children' | 'visibleDuration'
> &
  Shortcut<LayoutProps> &
  VisibleMonths;

type ButtonContextValue = ContextType<typeof ButtonContext>;

type LayoutProps = {
  cellDetail?: CalendarGridProps['cellDetail'];
  errorMessage?: ReactNode;
  footer?: ReactNode;
  heading?: ReactNode;
  isLoading?: boolean | undefined;
  loadingLabel?: string | undefined;
  renderCell?: CalendarGridProps['renderCell'];
};

// Children replace the default layout, so they can't mix with its props.
// Field's Shortcut, kept here so a calendar doesn't install Field.
type Shortcut<Layout> =
  | ({ children: Exclude<ReactNode, boolean | null | undefined> } & Partial<
      Record<keyof Layout, never>
    >)
  | ({ children?: undefined } & Layout);

type VisibleMonths = { visibleMonths?: number };

const rootClass = 'flex w-fit flex-col gap-3';

// The most months a calendar shows, for a place with room for fewer.
export const MaxMonthsContext = createContext(Infinity);

// The button slots around a calendar, which its own ButtonContext hides.
const OuterSlotsContext = createContext<ReturnType<typeof slotsOf>>(undefined);

const stepStyles = buttonStyles({
  intent: 'neutral',
  size: 'icon-sm',
  variant: 'ghost',
});

export function Calendar<
  T extends DateValue,
  M extends 'multiple' | 'single' = 'single',
>({ className, ...props }: CalendarProps<T, M>) {
  return (
    <OuterSlotsContext value={slotsOf(use(ButtonContext))}>
      <AriaCalendar<T, M>
        weeksInMonth={6}
        {...rootProps(props, use(MaxMonthsContext))}
        className={cx(rootClass, className)}
      />
    </OuterSlotsContext>
  );
}

export function CalendarHeader({
  children,
  hasNext = true,
  hasPrevious = true,
}: CalendarHeaderProps) {
  return (
    <div
      className="flex items-center justify-between gap-1"
      data-slot="calendar-header"
    >
      {hasPrevious ? <CalendarStep slot="previous" /> : <StepSpacer />}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
        {isEmptyNode(children) ? <CalendarHeading /> : children}
      </div>
      {hasNext ? <CalendarStep slot="next" /> : <StepSpacer />}
    </div>
  );
}

export function CalendarHeading({
  className,
  ...props
}: AriaCalendarHeadingProps) {
  return (
    <AriaCalendarHeading
      {...props}
      className={cn('text-sm font-medium', className)}
      data-slot="calendar-heading"
    />
  );
}

export function RangeCalendar<T extends DateValue>({
  className,
  ...props
}: RangeCalendarProps<T>) {
  const context = useSlottedContext(RangeCalendarContext, props.slot);
  const isDisabled = props.isDisabled ?? context?.isDisabled ?? false;
  return (
    <OuterSlotsContext value={slotsOf(use(ButtonContext))}>
      <AriaRangeCalendar<T>
        weeksInMonth={6}
        {...rootProps(props, use(MaxMonthsContext))}
        // React Aria saves a half-picked range as focus leaves, disabled or not.
        {...(isDisabled && { commitBehavior: 'reset' })}
        className={cx(rootClass, className)}
      />
    </OuterSlotsContext>
  );
}

// React Aria names the steppers in the user's language.
function CalendarStep({ slot }: { slot: 'next' | 'previous' }) {
  return (
    <AriaButton
      className={cn(stepStyles)}
      data-slot={`calendar-${slot}`}
      slot={slot}
    >
      {slot === 'previous' ? (
        <Icon.ChevronLeft aria-hidden className="rtl:rotate-180" />
      ) : (
        <Icon.ChevronRight aria-hidden className="rtl:rotate-180" />
      )}
    </AriaButton>
  );
}

function Layout({
  errorMessage,
  footer,
  isInvalid,
  ...rest
}: { isInvalid: boolean; months: number } & LayoutProps) {
  return (
    <>
      <Months {...rest} />
      {footer}
      {isInvalid && !isEmptyNode(errorMessage) ? (
        <Text
          className="text-sm text-destructive-text"
          data-slot="calendar-error"
          slot="errorMessage"
        >
          {errorMessage}
        </Text>
      ) : null}
    </>
  );
}

// The heading slot replaces the first month's heading only, so a dropdown
// renders once however many months show.
function Months({
  heading,
  isLoading = false,
  loadingLabel,
  months,
  ...cells
}: { months: number } & Omit<LayoutProps, 'errorMessage' | 'footer'>) {
  return (
    // React Aria's root drops aria-busy, so the months carry it.
    <div
      aria-busy={isLoading ? true : undefined}
      className="relative flex flex-wrap gap-6"
      data-slot="calendar-months"
    >
      {Array.from({ length: months }, (_, index) => (
        <div
          className={cn(
            'flex flex-col gap-2 transition-opacity',
            isLoading && 'opacity-50',
          )}
          data-slot="calendar-month"
          key={index}
        >
          <CalendarHeader
            hasNext={index === months - 1}
            hasPrevious={index === 0}
          >
            {index === 0 ? (
              heading
            ) : (
              <CalendarHeading offset={{ months: index }} />
            )}
          </CalendarHeader>
          <CalendarGrid {...cells} offset={{ months: index }} />
        </div>
      ))}
      {isLoading ? (
        <Spinner
          className="absolute inset-0 flex"
          label={loadingLabel}
          size="lg"
        />
      ) : null}
    </div>
  );
}

// Frees consumers' Buttons from React Aria's required stepper slot and puts
// back the slots from outside the calendar, such as a Dialog's close.
function OwnButtons({ children }: { children: ReactNode }) {
  const outer = use(OuterSlotsContext);
  const slots = slotsOf(use(ButtonContext));
  const value = slots && { slots: { ...outer, ...slots, [DEFAULT_SLOT]: {} } };
  return <ButtonContext value={value ?? null}>{children}</ButtonContext>;
}

// The props both calendars give React Aria's root.
function rootProps<P extends Shortcut<LayoutProps> & VisibleMonths>(
  {
    cellDetail,
    children,
    errorMessage,
    footer,
    heading,
    isLoading,
    loadingLabel,
    renderCell,
    visibleMonths,
    ...rest
  }: P,
  maxMonths: number,
) {
  const months = Math.min(wholeMonths(visibleMonths), maxMonths);
  const layout = { errorMessage, footer, heading, isLoading, loadingLabel };
  return {
    ...rest,
    children: ({ isInvalid }: { isInvalid: boolean }) => (
      <OwnButtons>
        {isEmptyNode(children) ? (
          <Layout
            {...layout}
            cellDetail={cellDetail}
            isInvalid={isInvalid}
            months={months}
            renderCell={renderCell}
          />
        ) : (
          children
        )}
      </OwnButtons>
    ),
    'data-slot': 'calendar',
    visibleDuration: { months },
  };
}

function slotsOf(value: ButtonContextValue) {
  return value !== null && value !== undefined && 'slots' in value
    ? value.slots
    : undefined;
}

function StepSpacer() {
  return <span aria-hidden className="size-control-sm shrink-0" />;
}

// React Aria's calendar throws on zero, negative or fractional months.
function wholeMonths(value: number | undefined): number {
  const whole = Math.trunc(value ?? 1);
  return Number.isFinite(whole) && whole > 0 ? whole : 1;
}

// The band runs behind a range's days and rounds at its ends and at each
// week's edges; forced colors repaint its fill, so it keeps a border there.
const bandStyles = tv({
  base: 'absolute inset-0 forced-colors:border-y forced-colors:border-[Highlight] [td:first-child_&]:rounded-s-control [td:last-child_&]:rounded-e-control',
  variants: {
    end: { false: '', true: 'rounded-e-control' },
    invalid: { false: 'bg-primary-subtle', true: 'bg-destructive-subtle' },
    start: { false: '', true: 'rounded-s-control' },
  },
});

const faceStyles = tv({
  base: [
    'relative flex size-full items-center justify-center rounded-control bg-linear-to-b from-transparent to-transparent tabular-nums',
    'group-data-hovered/cell:from-current/8 group-data-hovered/cell:to-current/8 group-data-pressed/cell:from-current/12 group-data-pressed/cell:to-current/12',
    'group-data-focus-visible/cell:outline-(length:--ring-width) group-data-focus-visible/cell:outline-offset-2 group-data-focus-visible/cell:outline-ring group-data-focus-visible/cell:outline-solid',
  ],
  variants: {
    // Text on a Highlight fill opts out of forced colors' backplate, and
    // opting out stops the focus outline adapting; the hover layer would wash
    // over the fill there.
    fill: {
      bandInvalid: 'text-destructive-text',
      invalid:
        'bg-destructive text-destructive-foreground forced-colors:bg-[Mark] forced-colors:bg-none forced-colors:text-[MarkText] forced-colors:forced-color-adjust-none forced-colors:group-data-focus-visible/cell:outline-[Highlight]',
      none: '',
      selected:
        'bg-primary text-primary-foreground forced-colors:bg-[Highlight] forced-colors:bg-none forced-colors:text-[HighlightText] forced-colors:forced-color-adjust-none forced-colors:group-data-focus-visible/cell:outline-[Highlight]',
    },
    inactive: {
      false: '',
      true: 'text-muted-foreground forced-colors:text-[GrayText]',
    },
    unavailable: { false: '', true: 'line-through' },
  },
});

export type CalendarCellProps = {
  // Read after the date, in the day's name.
  detail?:
    | ((values: CalendarCellRenderProps) => string | undefined)
    | string
    | undefined;
} & AriaCalendarCellProps;

export type CalendarGridProps = {
  // Text a screen reader reads after a day's date, such as a price renderCell
  // shows.
  cellDetail?:
    | ((values: CalendarCellRenderProps) => string | undefined)
    | undefined;
  offset?: { months: number };
  renderCell?: ((values: CalendarCellRenderProps) => ReactNode) | undefined;
};

type Fill = 'bandInvalid' | 'invalid' | 'none' | 'selected';

type RangeState = ContextType<typeof RangeCalendarStateContext>;

export function CalendarCell({
  children,
  className,
  detail,
  render,
  ...props
}: CalendarCellProps) {
  const range = use(RangeCalendarStateContext);
  return (
    <AriaCalendarCell
      {...props}
      className={cx(
        'group/cell relative flex size-9 cursor-default items-center justify-center text-sm outline-none select-none any-pointer-coarse:size-11',
        className,
      )}
      data-slot="calendar-cell"
      render={(domProps, values) => {
        const named = withDetail(domProps, values, detail);
        return render ? render(named, values) : <div {...named} />;
      }}
    >
      {(values) => {
        const isBand = isInBand(values, range);
        return (
          <>
            {isBand ? <Band values={values} /> : null}
            <span
              className={cn(
                faceStyles({
                  fill: fillOf(values, range !== null, isBand),
                  inactive: values.isDisabled || values.isUnavailable,
                  unavailable: values.isUnavailable,
                }),
              )}
              data-slot="calendar-day"
            >
              {typeof children === 'function'
                ? children({ ...values, defaultChildren: values.formattedDate })
                : (children ?? values.formattedDate)}
              {/* Custom contents own the whole day, so they mark today themselves. */}
              {children === undefined && values.isToday ? <TodayMark /> : null}
            </span>
          </>
        );
      }}
    </AriaCalendarCell>
  );
}

// Days repeated from a neighboring month that's also on screen are hidden.
export function CalendarGrid({
  cellDetail,
  renderCell,
  ...props
}: CalendarGridProps) {
  return (
    <AriaCalendarGrid
      className="border-collapse border-spacing-0"
      data-slot="calendar-grid"
      {...props}
    >
      <AriaCalendarGridHeader>
        {(day) => (
          <AriaCalendarHeaderCell className="h-8 p-0 text-xs font-normal text-muted-foreground">
            {day}
          </AriaCalendarHeaderCell>
        )}
      </AriaCalendarGridHeader>
      <AriaCalendarGridBody className="[&_td]:p-0 [&_td:has(>[data-outside-month]:not([data-outside-visible-range]))]:invisible">
        {(date) => (
          <CalendarCell date={date} detail={cellDetail}>
            {renderCell}
          </CalendarCell>
        )}
      </AriaCalendarGridBody>
    </AriaCalendarGrid>
  );
}

function Band({ values }: { values: CalendarCellRenderProps }) {
  return (
    <span
      aria-hidden
      className={cn(
        bandStyles({
          end: values.isSelectionEnd,
          invalid: values.isInvalid,
          start: values.isSelectionStart,
        }),
      )}
      data-slot="calendar-band"
    />
  );
}

// A range fills only its ends, an outside-month end included; the band shows
// the days between.
function fillOf(
  values: CalendarCellRenderProps,
  isRange: boolean,
  isBand: boolean,
): Fill {
  const isEnd = values.isSelectionStart || values.isSelectionEnd;
  if ((!isRange || isEnd) && (isBand || values.isSelected)) {
    return values.isInvalid ? 'invalid' : 'selected';
  }
  return isBand && values.isInvalid ? 'bandInvalid' : 'none';
}

// React Aria never selects outside days, so the band is extended through
// those inside the range by hand, skipping the days it wouldn't select.
function isInBand(values: CalendarCellRenderProps, state: RangeState): boolean {
  const range = state?.highlightedRange;
  if (state === null || range === undefined || range === null) return false;
  if (values.isSelected) return true;
  return (
    values.isOutsideMonth &&
    (!values.isUnavailable || values.isInvalid) &&
    !state.isDisabled &&
    !state.isInvalid(values.date) &&
    values.date.compare(range.start) >= 0 &&
    values.date.compare(range.end) <= 0
  );
}

function TodayMark() {
  return (
    <span
      aria-hidden
      className="absolute inset-x-0 bottom-1 mx-auto size-1 rounded-full border-2 border-current"
      data-slot="calendar-today"
    />
  );
}

// React Aria names the day itself and drops any other label.
function withDetail(
  domProps: ComponentProps<'div'>,
  values: CalendarCellRenderProps,
  detail: CalendarCellProps['detail'],
) {
  const text = typeof detail === 'function' ? detail(values) : detail;
  const label = [domProps['aria-label'], text?.trim()]
    .filter(Boolean)
    .join(', ');
  return { ...domProps, 'aria-label': label };
}
