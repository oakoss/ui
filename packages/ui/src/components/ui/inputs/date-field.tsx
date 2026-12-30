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

// React Aria gives a press that misses every segment to one of its choosing, so
// each is as tall as the field; ::before paints the focus fill at the text's
// height. Text on a Highlight fill opts out of forced colors, or the backplate
// covers it. Segments are spans, so a disabled one paints GrayText itself.
const segmentClass =
  'relative isolate flex items-center self-stretch px-0.5 whitespace-pre tabular-nums caret-transparent outline-none before:absolute before:inset-0 before:-z-1 before:my-auto before:h-lh before:rounded-xs type-literal:px-0 data-placeholder:text-muted-foreground focus:text-accent-foreground focus:before:bg-accent focus:data-invalid:text-destructive-foreground focus:data-invalid:before:bg-destructive forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:focus:before:bg-[Highlight] forced-colors:data-disabled:text-[GrayText]';

// The first segment that isn't a literal covers the field's start padding too.
// Physical sides, since React Aria lays segments out left to right, and :dir()
// since `rtl:` also matches a left-to-right field in a right-to-left page.
const startClass =
  'nth-[1_of_:not([data-type=literal])]:after:absolute nth-[1_of_:not([data-type=literal])]:after:inset-y-0 nth-[1_of_:not([data-type=literal])]:after:-left-control-x nth-[1_of_:not([data-type=literal])]:after:w-control-x [&:dir(rtl)]:nth-[1_of_:not([data-type=literal])]:after:-right-control-x [&:dir(rtl)]:nth-[1_of_:not([data-type=literal])]:after:left-auto';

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
  return (
    <AriaDateSegment
      {...props}
      className={cx([segmentClass, startClass], className)}
      data-slot="date-segment"
    >
      {/* A flex item keeps a separator that's only a space. */}
      {children ??
        (({ text, type }) => (type === 'literal' ? <span>{text}</span> : text))}
    </AriaDateSegment>
  );
}
