import type { Context, ReactNode, Ref } from 'react';

import { useObjectRef } from 'react-aria';
import {
  type ContextValue,
  FormContext,
  useSlottedContext,
} from 'react-aria-components';

import {
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';
import { labelOr } from '#/lib/value-missing';

// InputGroup's slots, named here so a field needn't install InputGroup.
export type FieldRequirementProps = {
  end?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
  start?: ReactNode;
} & FieldMessages &
  RequirementProps;

export type FieldValidation = {
  allowsCustomValue: boolean;
  isAria: boolean;
  isDisabled: boolean;
  isReadOnly: boolean;
  isRequired: boolean;
};

export type Requirement<T, E> = Readonly<{
  context: Context<ContextValue<T, E>>;
  defaultLabel: string;
  // Native validation keeps the browser's own, translated message unless
  // requiredLabel words it, or the field rewords it.
  rewordsNative?: boolean;
}>;

export type RequirementProps = {
  allowsCustomValue?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  slot?: null | string;
  validationBehavior?: 'aria' | 'native';
};

// Splits a field's messages, with its missing-value wording, from the props
// for React Aria, and resolves whether it reports a missing value. See
// components.md.
export function useFieldRequirement<
  T extends RequirementProps,
  E extends Element,
  P extends FieldRequirementProps,
>(
  { context, defaultLabel, rewordsNative }: Requirement<T, E>,
  {
    description,
    end,
    errorMessage,
    errors,
    label,
    ref,
    requiredLabel,
    start,
    ...props
  }: P,
) {
  const fieldRef = useObjectRef(ref);
  const missingLabel = labelOr(requiredLabel, defaultLabel);
  const own = useSlottedContext(context, props.slot);
  const validation = useValidation(props, own);
  const isReworded = rewordsNative === true || missingLabel === requiredLabel;
  return {
    fieldRef,
    isReported: isReported(validation),
    messages: {
      description,
      end,
      errorMessage:
        errorMessage ??
        (isReworded ? requiredMessage(errors, missingLabel) : undefined),
      errors,
      label,
      start,
    },
    missingLabel,
    own,
    props,
    validation,
  };
}

// Under aria validation, required and editable: native validation reports
// itself, and a user can't fix a disabled or read-only field.
function isReported({
  isAria,
  isDisabled,
  isReadOnly,
  isRequired,
}: FieldValidation) {
  return isAria && isRequired && !isDisabled && !isReadOnly;
}

// Resolved as React Aria does: prop, then context, then Form.
function useValidation(
  props: RequirementProps,
  own: null | RequirementProps | undefined,
): FieldValidation {
  const form = useSlottedContext(FormContext);
  const behavior =
    props.validationBehavior ??
    own?.validationBehavior ??
    form?.validationBehavior ??
    'native';
  return {
    allowsCustomValue:
      props.allowsCustomValue ?? own?.allowsCustomValue ?? false,
    isAria: behavior === 'aria',
    isDisabled: props.isDisabled ?? own?.isDisabled ?? false,
    isReadOnly: props.isReadOnly ?? own?.isReadOnly ?? false,
    isRequired: props.isRequired ?? own?.isRequired ?? false,
  };
}
