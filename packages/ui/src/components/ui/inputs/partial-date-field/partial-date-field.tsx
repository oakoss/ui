import type { ReactNode } from 'react';

import { TextField as AriaTextField } from 'react-aria-components';

import {
  FieldDescription,
  FieldError,
  FieldLabel,
  type FieldMessages,
} from '#/components/ui/inputs/field';
import { Input } from '#/components/ui/inputs/input';
import { DecoratedInputGroup } from '#/components/ui/inputs/input-group';
import { cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';
import { toEDTF } from '#/lib/partial-date';

import { DateCalendar } from './partial-date-calendar';
import { DateLine } from './partial-date-line';
import {
  exampleOf,
  type PartialDateFieldProps,
  type PartProps,
  usePartialDateField,
} from './use-partial-date-field';

export type { PartialDateFieldMessages } from './partial-date-messages';
export type {
  PartialDateFieldProps,
  PartialDateReading,
  PartialDateValue,
} from './use-partial-date-field';

export function PartialDateField({
  className,
  dateName,
  placeholder,
  size,
  ...props
}: PartialDateFieldProps) {
  const { fieldProps, messages, parts } = usePartialDateField(props);
  const { date } = parts.field;
  return (
    <AriaTextField
      {...fieldProps}
      className={cx('flex flex-col gap-2', className)}
      data-slot="partial-date-field"
    >
      {(state) => (
        <>
          <FieldParts
            {...messages}
            {...parts}
            {...state}
            control={<Input {...defined({ placeholder })} size={size} />}
            size={size}
          />
          {dateName === undefined ? null : (
            <input
              {...defined({ form: props.form })}
              disabled={state.isDisabled}
              name={dateName}
              type="hidden"
              value={date === null ? '' : toEDTF(date)}
            />
          )}
        </>
      )}
    </AriaTextField>
  );
}

function FieldParts({
  control,
  description,
  errorMessage,
  errors,
  isDisabled,
  isReadOnly,
  isRequired,
  label,
  size,
  ...parts
}: {
  control: ReactNode;
  isDisabled: boolean;
  isReadOnly: boolean;
  isRequired: boolean;
} & FieldMessages &
  PartProps &
  Pick<PartialDateFieldProps, 'size'>) {
  const { field, limits, text } = parts;
  const example =
    description === undefined ? exampleOf(field, limits, text) : description;
  return (
    <>
      <Label isRequired={isRequired}>{label}</Label>
      <DecoratedInputGroup
        axis="inline"
        end={
          isReadOnly ? null : (
            <DateCalendar {...parts} isDisabled={isDisabled} />
          )
        }
        size={size}
      >
        {control}
      </DecoratedInputGroup>
      {isEmptyNode(example) ? null : (
        <FieldDescription>{example}</FieldDescription>
      )}
      {/* Keeps a line's height, so nothing below moves as text is read. */}
      <div className="flex min-h-5 flex-col gap-2">
        <FieldError errors={errors}>{errorMessage}</FieldError>
        <DateLine {...parts} isLocked={isDisabled || isReadOnly} />
      </div>
    </>
  );
}

function Label({
  children,
  isRequired,
}: {
  children: ReactNode;
  isRequired: boolean;
}) {
  if (isEmptyNode(children)) return null;
  return (
    <FieldLabel>
      {children}
      {isRequired ? (
        <span aria-hidden className="text-destructive-text">
          *
        </span>
      ) : null}
    </FieldLabel>
  );
}
