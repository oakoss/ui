import type { Ref } from 'react';

import {
  TimeField as AriaTimeField,
  type TimeFieldProps as AriaTimeFieldProps,
  type TimeValue,
} from 'react-aria-components';

import type { Shortcut } from '#/components/ui/inputs/field';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import {
  DateFieldGroup,
  type DateFieldLayoutProps,
  DateInput,
} from '#/components/ui/inputs/date-field';
import { useFieldShortcut } from '#/components/ui/inputs/input-group';
import {
  missingFields,
  useValueMissing,
} from '#/components/ui/inputs/report-value-missing';
import { cx } from '#/lib/cx';

export type TimeFieldProps<T extends TimeValue = TimeValue> = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaTimeFieldProps<T>, 'children'> &
  Shortcut<DateFieldLayoutProps>;

export function TimeField<T extends TimeValue = TimeValue>({
  children,
  className,
  size,
  ...rest
}: TimeFieldProps<T>) {
  const { props, ...missing } = useValueMissing(missingFields.timeField, rest);
  const { decorations, fieldProps, layout } = useFieldShortcut(
    missing.messages,
    props,
  );
  return (
    <AriaTimeField<T>
      {...fieldProps}
      className={cx('flex flex-col gap-2', className)}
      data-slot="time-field"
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
    </AriaTimeField>
  );
}
