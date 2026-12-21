import { type ReactNode, type Ref, use } from 'react';
import {
  DateField as AriaDateField,
  type DateFieldProps as AriaDateFieldProps,
  DateInput as AriaDateInput,
  type DateInputProps as AriaDateInputProps,
  DateSegment as AriaDateSegment,
  type DateSegmentProps as AriaDateSegmentProps,
  type DateValue,
  GroupContext,
  useSlottedContext,
} from 'react-aria-components';

import type { FieldMessages, Shortcut } from '#/components/ui/inputs/field';
import type { InputSize } from '#/components/ui/inputs/input';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import {
  DecoratedInputGroup,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  missingFields,
  useValueMissing,
} from '#/components/ui/inputs/report-value-missing';
import { cn, cx, defined } from '#/lib/cx';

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

// Text on a Highlight fill opts out of forced colors, or the backplate covers
// it. Segments are spans, so a disabled one paints GrayText itself.
const segmentClass =
  'rounded-xs px-0.5 whitespace-nowrap tabular-nums caret-transparent outline-hidden type-literal:px-0 data-placeholder:text-muted-foreground focus:bg-accent focus:text-accent-foreground focus:data-invalid:bg-destructive focus:data-invalid:text-destructive-foreground forced-colors:focus:bg-[Highlight] forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:data-disabled:text-[GrayText]';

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
    <AriaDateField<T>
      {...fieldProps}
      {...defined({ granularity })}
      className={cx('flex flex-col gap-2', className)}
      data-slot="date-field"
      ref={missing.fieldRef}
    >
      {children === undefined ? (
        layout(
          <>
            <DateFieldGroup size={size} {...decorations}>
              <DateInput />
            </DateFieldGroup>
            {missing.report}
          </>,
        )
      ) : (
        <>
          {children}
          {missing.report}
        </>
      )}
    </AriaDateField>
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

export function DateSegment({ className, ...props }: AriaDateSegmentProps) {
  return (
    <AriaDateSegment
      {...props}
      className={cx(segmentClass, className)}
      data-slot="date-segment"
    />
  );
}
