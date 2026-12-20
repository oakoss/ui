import type { Context, ReactNode, Ref } from 'react';

import { useObjectRef } from 'react-aria';
import {
  type ContextValue,
  FormContext,
  useSlottedContext,
  type ValidationResult,
} from 'react-aria-components';

import {
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';
import {
  type CommitOn,
  type ErrorTiming,
  useErrorGate,
} from '#/hooks/use-error-timing';

const validity = {
  badInput: false,
  customError: false,
  patternMismatch: false,
  rangeOverflow: false,
  rangeUnderflow: false,
  stepMismatch: false,
  tooLong: false,
  tooShort: false,
  typeMismatch: false,
  valid: true,
  valueMissing: false,
} satisfies ValidityState;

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
  commitOn?: CommitOn;
  context: Context<ContextValue<T, E>>;
  defaultLabel: string;
  // Native validation keeps the browser's own, translated message unless
  // requiredLabel words it, or the field rewords it.
  rewordsNative?: boolean;
}>;

export type RequirementProps = {
  allowsCustomValue?: boolean;
  endName?: string;
  errorTiming?: ErrorTiming;
  isDisabled?: boolean;
  isInvalid?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  name?: string;
  onChange?: (...args: never[]) => void;
  slot?: null | string;
  startName?: string;
  validationBehavior?: 'aria' | 'native';
};

// A blank label is no label: as a required message it would mark the field
// invalid with nothing to read.
export function labelOr(label: string | undefined, fallback: string): string {
  return label === undefined || label.trim() === '' ? fallback : label;
}

// The result a native required input reports, for a field that reports its
// own; see components.md.
export function missingResult(
  isMissing: boolean,
  requiredLabel: string,
): ValidationResult {
  return {
    isInvalid: isMissing,
    validationDetails: {
      ...validity,
      valid: !isMissing,
      valueMissing: isMissing,
    },
    validationErrors: isMissing ? [requiredLabel] : [],
  };
}

// Splits a field's messages, with its missing-value wording, from the props
// for React Aria, and resolves whether it reports a missing value. See
// components.md.
export function useFieldRequirement<
  T extends RequirementProps,
  E extends Element,
  P extends FieldRequirementProps,
>(
  requirement: Requirement<T, E>,
  {
    description,
    end,
    errorMessage,
    errors,
    errorTiming,
    label,
    ref,
    requiredLabel,
    start,
    ...rest
  }: P,
) {
  const fieldRef = useObjectRef(ref);
  const missingLabel = labelOr(requiredLabel, requirement.defaultLabel);
  const own = useSlottedContext(requirement.context, rest.slot);
  const validation = useValidation(rest, own);
  const isReworded =
    requirement.rewordsNative === true || missingLabel === requiredLabel;
  const gate = useErrorGate(fieldRef, gated(rest, own), {
    commitOn: requirement.commitOn ?? 'blur',
    isAria: validation.isAria,
    timing: errorTiming,
  });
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
    props: { ...rest, ...gate },
    validation,
  };
}

// A context's isInvalid or name counts as the consumer's own.
function gated(
  props: RequirementProps,
  own: null | RequirementProps | undefined,
) {
  return {
    endName: props.endName ?? own?.endName,
    isInvalid: props.isInvalid ?? own?.isInvalid,
    name: props.name ?? own?.name,
    onChange: props.onChange,
    startName: props.startName ?? own?.startName,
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
