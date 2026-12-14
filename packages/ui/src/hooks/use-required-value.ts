import { type RefObject, useRef } from 'react';
import {
  CheckboxFieldContext,
  NumberFieldContext,
  SearchFieldContext,
  SwitchFieldContext,
  TextFieldContext,
} from 'react-aria-components';

import {
  type FieldRequirementProps,
  type Requirement,
  type RequirementProps,
  useFieldRequirement,
} from '#/hooks/use-field-requirement';
import { useMissingAttempt } from '#/hooks/use-missing-on-submit';

type RequiredField<V, C extends ValueProps<V>> = Readonly<{
  isEmpty: (value: V) => boolean;
}> &
  Requirement<C, HTMLDivElement>;

type Validate<V> = (value: V) => null | string | string[] | true | undefined;

type ValueProps<V> = { validate?: Validate<V> } & RequirementProps;

const requiredField = <V, C extends ValueProps<V>>(
  field: RequiredField<V, C>,
) => field;

const isBlank = (value: string) => value === '';

const isOff = (isSelected: boolean) => !isSelected;

// Empty is what native `required` sees: no characters, untrimmed, and an
// unchecked box.
export const requiredFields = {
  checkbox: requiredField({
    commitOn: 'change',
    context: CheckboxFieldContext,
    defaultLabel: 'Check this box.',
    isEmpty: isOff,
  }),
  number: requiredField({
    commitOn: 'change',
    context: NumberFieldContext,
    defaultLabel: 'Enter a number.',
    isEmpty: (value: number) => Number.isNaN(value),
  }),
  search: requiredField({
    context: SearchFieldContext,
    defaultLabel: 'Enter a value.',
    isEmpty: isBlank,
  }),
  // The browser's message speaks of a checkbox, so a switch rewords it.
  switch: requiredField({
    commitOn: 'change',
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
  P extends FieldRequirementProps & ValueProps<V>,
>(field: RequiredField<V, C>, fieldProps: P) {
  const required = useFieldRequirement(field, fieldProps);
  const { validate, ...props } = required.props;
  const attempt = useEmptyAttempt(required.fieldRef, field.isEmpty);
  const fieldValidate = validate ?? required.own?.validate;
  return {
    fieldProps: {
      ref: required.fieldRef,
      validate: required.isReported
        ? (value: V) => {
            attempt.track(value);
            const result = fieldValidate?.(value);
            if (isError(result)) return result;
            return attempt.isFlagged && field.isEmpty(value)
              ? required.missingLabel
              : result;
          }
        : fieldValidate,
    },
    live: attempt.live,
    messages: required.messages,
    props,
  };
}

function isError(result: ReturnType<Validate<unknown>>): boolean {
  if (Array.isArray(result)) return result.length > 0;
  return typeof result === 'string' && result !== '';
}

// Whether the last submit attempt found the value `track` last saw empty. React
// Aria validates the field's value on every change, so an uncontrolled field
// counts and a decoration's input doesn't. At the attempt `live` overrides it
// for NumberField, whose typed text React Aria validates only once committed;
// the message still judges the validated value, which `live` trails by a render.
function useEmptyAttempt<V>(
  ref: RefObject<HTMLElement | null>,
  isEmpty: (value: V) => boolean,
) {
  const last = useRef<{ value: V }>(null);
  const live = useRef<{ value: V }>(null);
  const isFlagged = useMissingAttempt(ref, () => {
    const seen = live.current ?? last.current;
    return seen !== null && isEmpty(seen.value);
  });
  const track = (value: V) => {
    last.current = { value };
  };
  return { isFlagged, live, track };
}
