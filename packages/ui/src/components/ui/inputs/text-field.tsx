import type { Ref } from 'react';

import {
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';

import type { FieldMessages, Shortcut } from '#/components/ui/inputs/field';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import { Input, type InputSize } from '#/components/ui/inputs/input';
import {
  DecoratedInputGroup,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  requiredFields,
  useRequiredValue,
} from '#/components/ui/inputs/report-value-missing';
import { Textarea, type TextareaProps } from '#/components/ui/inputs/textarea';
import { cx, defined } from '#/lib/cx';

export type TextareaFieldProps = Omit<
  AriaTextFieldProps,
  'children' | 'pattern' | 'type'
> &
  RequiredProps &
  Shortcut<
    LayoutProps & Pick<TextareaProps, 'autoGrow' | 'maxRows' | 'minRows'>
  >;

export type TextFieldProps = Omit<AriaTextFieldProps, 'children'> &
  RequiredProps &
  Shortcut<LayoutProps>;

type LayoutProps = {
  placeholder?: string | undefined;
  size?: InputSize | undefined;
} & FieldMessages &
  InputGroupSlots;

type RequiredProps = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
};

export function TextareaField({
  autoGrow,
  children,
  className,
  maxRows,
  minRows,
  placeholder,
  size,
  ...props
}: TextareaFieldProps) {
  const required = useRequiredValue(requiredFields.text, props);
  const { decorations, fieldProps, isUndecorated, layout } = useFieldShortcut(
    required.messages,
    required.props,
  );
  const control = (
    <Textarea
      autoGrow={autoGrow}
      maxRows={maxRows}
      minRows={minRows}
      placeholder={placeholder}
      size={size}
    />
  );
  return (
    <AriaTextField
      {...fieldProps}
      className={cx('flex flex-col gap-2', className)}
      data-slot="textarea-field"
      {...required.fieldProps}
    >
      {children === undefined
        ? layout(
            isUndecorated ? (
              control
            ) : (
              <DecoratedInputGroup axis="block" size={size} {...decorations}>
                {control}
              </DecoratedInputGroup>
            ),
          )
        : required.layout(children)}
    </AriaTextField>
  );
}

export function TextField({
  children,
  className,
  placeholder,
  size,
  ...props
}: TextFieldProps) {
  const required = useRequiredValue(requiredFields.text, props);
  const { decorations, fieldProps, isUndecorated, layout } = useFieldShortcut(
    required.messages,
    required.props,
  );
  const control = <Input {...defined({ placeholder })} size={size} />;
  return (
    <AriaTextField
      {...fieldProps}
      className={cx('flex flex-col gap-2', className)}
      data-slot="text-field"
      {...required.fieldProps}
    >
      {children === undefined
        ? layout(
            isUndecorated ? (
              control
            ) : (
              <DecoratedInputGroup axis="inline" size={size} {...decorations}>
                {control}
              </DecoratedInputGroup>
            ),
          )
        : required.layout(children)}
    </AriaTextField>
  );
}
