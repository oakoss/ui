import {
  type Context,
  type ReactNode,
  type Ref,
  type RefObject,
  useRef,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  CheckboxFieldContext,
  type ContextValue,
  FormContext,
  NumberFieldContext,
  SearchFieldContext,
  SwitchFieldContext,
  TextFieldContext,
  useSlottedContext,
} from 'react-aria-components';

import {
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';
import { useMissingAttempt } from '#/hooks/use-missing-on-submit';
import { labelOr } from '#/lib/value-missing';

// A field's messages and InputGroup's slots, named here so a field needn't
// install InputGroup.
type Messages = { end?: ReactNode; start?: ReactNode } & FieldMessages;

type RequiredField<V, C extends ValueProps<V>> = Readonly<{
  context: Context<ContextValue<C, HTMLDivElement>>;
  defaultLabel: string;
  isEmpty: (value: V) => boolean;
  // The browser's message speaks of a checkbox, so a switch rewords it.
  rewordsNative?: boolean;
}>;

type Validate<V> = (value: V) => null | string | string[] | true | undefined;

type ValueProps<V> = {
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  slot?: null | string;
  validate?: Validate<V>;
  validationBehavior?: 'aria' | 'native';
};

const requiredField = <V, C extends ValueProps<V>>(
  field: RequiredField<V, C>,
) => field;

const isBlank = (value: string) => value === '';

const isOff = (isSelected: boolean) => !isSelected;

// Empty is what native `required` sees: no characters, untrimmed, and an
// unchecked box.
export const requiredFields = {
  checkbox: requiredField({
    context: CheckboxFieldContext,
    defaultLabel: 'Check this box.',
    isEmpty: isOff,
  }),
  number: requiredField({
    context: NumberFieldContext,
    defaultLabel: 'Enter a number.',
    isEmpty: (value: number) => Number.isNaN(value),
  }),
  search: requiredField({
    context: SearchFieldContext,
    defaultLabel: 'Enter a value.',
    isEmpty: isBlank,
  }),
  switch: requiredField({
    context: SwitchFieldContext,
    defaultLabel: 'Turn this on.',
    isEmpty: isOff,
    rewordsNative: true,
  }),
  text: requiredField({
    context: TextFieldContext,
    defaultLabel: 'Enter a value.',
    isEmpty: isBlank,
  }),
} as const;

// Reports a missing value through `validate`, after the field's own, once an
// aria-validation submit attempt finds the field empty. See components.md.
export function useRequiredValue<
  V,
  C extends ValueProps<V>,
  P extends { ref?: Ref<HTMLDivElement>; requiredLabel?: string } & Messages &
    ValueProps<V>,
>(
  { context, defaultLabel, isEmpty, rewordsNative }: RequiredField<V, C>,
  {
    description,
    end,
    errorMessage,
    errors,
    label: fieldLabel,
    ref,
    requiredLabel,
    start,
    validate,
    ...props
  }: P,
) {
  const fieldRef = useObjectRef(ref);
  const label = labelOr(requiredLabel, defaultLabel);
  const own = useSlottedContext(context, props.slot);
  const isReported = useIsReported(props, own);
  const [isFlagged, track] = useEmptyAttempt(fieldRef, isEmpty);
  const isReworded = rewordsNative === true || label === requiredLabel;
  const fieldValidate = validate ?? own?.validate;
  return {
    fieldProps: {
      ref: fieldRef,
      validate: isReported
        ? (value: V) => {
            track(value);
            const result = fieldValidate?.(value);
            if (isError(result)) return result;
            return isFlagged && isEmpty(value) ? label : result;
          }
        : fieldValidate,
    },
    messages: {
      description,
      end,
      errorMessage: errorMessage ?? nativeMessage(errors, label, isReworded),
      errors,
      label: fieldLabel,
      start,
    },
    props,
  };
}

function isError(result: ReturnType<Validate<unknown>>): boolean {
  if (Array.isArray(result)) return result.length > 0;
  return typeof result === 'string' && result !== '';
}

// Native validation keeps the browser's own, translated message unless
// requiredLabel, or the field, rewords it.
function nativeMessage(
  errors: FieldMessages['errors'],
  label: string,
  isReworded: boolean,
) {
  return isReworded ? requiredMessage(errors, label) : undefined;
}

// Whether the last submit attempt found the value `track` last saw empty. React
// Aria validates the field's value on every change, so an uncontrolled field
// counts and a decoration's input doesn't.
function useEmptyAttempt<V>(
  ref: RefObject<HTMLElement | null>,
  isEmpty: (value: V) => boolean,
) {
  const last = useRef<{ value: V }>(null);
  const isFlagged = useMissingAttempt(
    ref,
    () => last.current !== null && isEmpty(last.current.value),
  );
  const track = (value: V) => {
    last.current = { value };
  };
  return [isFlagged, track] as const;
}

// Resolved as React Aria does: prop, then context, then Form. Native validation
// skips disabled and read-only inputs, and reports itself.
function useIsReported<V>(
  props: ValueProps<V>,
  own: null | undefined | ValueProps<V>,
): boolean {
  const form = useSlottedContext(FormContext);
  const behavior =
    props.validationBehavior ??
    own?.validationBehavior ??
    form?.validationBehavior;
  return (
    behavior === 'aria' &&
    (props.isRequired ?? own?.isRequired ?? false) &&
    !(props.isDisabled ?? own?.isDisabled ?? false) &&
    !(props.isReadOnly ?? own?.isReadOnly ?? false)
  );
}
