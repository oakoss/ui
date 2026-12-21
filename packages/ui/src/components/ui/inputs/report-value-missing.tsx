import {
  type Context,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useRef,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  CheckboxFieldContext,
  ComboBoxContext,
  ComboBoxStateContext,
  type ContextValue,
  DateFieldContext,
  DateFieldStateContext,
  DatePickerContext,
  DatePickerStateContext,
  DateRangePickerContext,
  DateRangePickerStateContext,
  FormContext,
  NumberFieldContext,
  RadioGroupContext,
  RadioGroupStateContext,
  SearchFieldContext,
  SelectContext,
  SelectStateContext,
  SwitchFieldContext,
  TextFieldContext,
  TimeFieldContext,
  TimeFieldStateContext,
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
  useMissingAttempt,
  useMissingOnSubmit,
} from '#/hooks/use-field-validation';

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
  allowsCustomValue?: boolean | undefined;
  endName?: string | undefined;
  errorTiming?: ErrorTiming;
  isDisabled?: boolean | undefined;
  isInvalid?: boolean | undefined;
  isReadOnly?: boolean | undefined;
  isRequired?: boolean | undefined;
  name?: string | undefined;
  onChange?: ((...args: never[]) => void) | undefined;
  slot?: null | string | undefined;
  startName?: string | undefined;
  validationBehavior?: 'aria' | 'native' | undefined;
};

type MissingField<S, T, E> = Readonly<{
  isEmpty: (state: S, validation: FieldValidation) => boolean;
  stateContext: Context<null | S>;
}> &
  Requirement<T, E>;

// A field's own context props, named so emitted declarations needn't
// reference React Aria's WithRef (TS2883).
type Own<T> = null | T | undefined;

type ValidationState = { updateValidation: (result: ValidationResult) => void };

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
  const own: Own<T> = useSlottedContext(requirement.context, rest.slot);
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

// These fields word native validation's message too.
const missingField = <
  S extends ValidationState,
  T extends RequirementProps,
  E extends Element,
>(
  field: MissingField<S, T, E>,
): MissingField<S, T, E> => ({
  ...field,
  rewordsNative: field.rewordsNative ?? true,
});

// A date or time field's value stays null until every segment is filled.
const isNullValue = (state: { value: unknown }) => state.value === null;

// A single selection is null when empty, a multiple one an empty list.
const isNoSelection = ({ value }: { value: unknown }) =>
  value === null || (Array.isArray(value) && value.length === 0);

// How each field tells it's empty, and its default message.
export const missingFields = {
  // Typed text is a value only where it can be one; otherwise it submits
  // empty, as native validation sees it.
  comboBox: missingField({
    context: ComboBoxContext,
    defaultLabel: 'Select an option.',
    isEmpty: (state, { allowsCustomValue }) =>
      isNoSelection(state) && (!allowsCustomValue || state.inputValue === ''),
    stateContext: ComboBoxStateContext,
  }),
  dateField: missingField({
    context: DateFieldContext,
    defaultLabel: 'Enter a date.',
    isEmpty: isNullValue,
    stateContext: DateFieldStateContext,
  }),
  datePicker: missingField({
    context: DatePickerContext,
    defaultLabel: 'Enter a date.',
    isEmpty: isNullValue,
    stateContext: DatePickerStateContext,
  }),
  // Missing either end, as a pair of required native inputs with one blank.
  dateRangePicker: missingField({
    context: DateRangePickerContext,
    defaultLabel: 'Enter a date range.',
    isEmpty: ({ value }) => value.start === null || value.end === null,
    stateContext: DateRangePickerStateContext,
  }),
  radioGroup: missingField({
    commitOn: 'change',
    context: RadioGroupContext,
    defaultLabel: 'Select an option.',
    isEmpty: (state) => state.selectedValue === null,
    stateContext: RadioGroupStateContext,
  }),
  select: missingField({
    commitOn: 'change',
    context: SelectContext,
    defaultLabel: 'Select an option.',
    isEmpty: isNoSelection,
    stateContext: SelectStateContext,
  }),
  timeField: missingField({
    context: TimeFieldContext,
    defaultLabel: 'Enter a time.',
    isEmpty: isNullValue,
    stateContext: TimeFieldStateContext,
  }),
} as const;

type RequiredField<V, C extends ValueProps<V>> = Readonly<{
  isEmpty: (value: V) => boolean;
}> &
  Requirement<C, HTMLDivElement>;

type Validate<V> = (value: V) => null | string | string[] | true | undefined;

type ValueProps<V> = { validate?: Validate<V> } & RequirementProps;

// Splits off a field's messages, with the default error, from the props for
// React Aria; the report element goes anywhere inside it. See components.md.
export function useValueMissing<
  S extends ValidationState,
  T extends RequirementProps,
  E extends Element,
  P extends FieldRequirementProps,
>(field: MissingField<S, T, E>, fieldProps: P) {
  const { fieldRef, isReported, messages, missingLabel, props, validation } =
    useFieldRequirement(field, fieldProps);
  const report = (
    <ReportValueMissing
      fieldRef={fieldRef}
      isEmpty={field.isEmpty}
      isReported={isReported}
      requiredLabel={missingLabel}
      stateContext={field.stateContext}
      validation={validation}
    />
  );
  return { fieldRef, messages, props, report };
}

export function withReport(content: ReactNode, report: ReactNode) {
  return (
    <>
      {content}
      {report}
    </>
  );
}

// Under aria validation, reports the valueMissing a native input would, after
// a submit attempt that found the field empty. React Aria never runs
// `validate` on an empty value, and in native validation the field's own
// input reports it.
function ReportValueMissing<S extends ValidationState>({
  fieldRef,
  isEmpty,
  isReported,
  requiredLabel,
  stateContext,
  validation,
}: {
  fieldRef: RefObject<HTMLElement | null>;
  isEmpty: MissingField<S, RequirementProps, Element>['isEmpty'];
  isReported: boolean;
  requiredLabel: string;
  stateContext: Context<null | S>;
  validation: FieldValidation;
}) {
  const state = use(stateContext);
  const isMissing = useMissingOnSubmit(
    fieldRef,
    isReported && state !== null && isEmpty(state, validation),
  );
  useEffect(() => {
    // Native validation stores this as the input's pending result, so it's
    // sent only under aria.
    if (validation.isAria)
      state?.updateValidation(missingResult(isMissing, requiredLabel));
  });
  return null;
}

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
  const reported = required.isReported
    ? (value: V) => {
        attempt.track(value);
        const result = fieldValidate?.(value);
        if (isError(result)) return result;
        return attempt.isFlagged && field.isEmpty(value)
          ? required.missingLabel
          : result;
      }
    : fieldValidate;
  const ref = required.fieldRef;
  return {
    fieldProps: reported === undefined ? { ref } : { ref, validate: reported },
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
  const lastRef = useRef<{ value: V }>(null);
  const liveRef = useRef<{ value: V }>(null);
  const isFlagged = useMissingAttempt(ref, () => {
    const seen = liveRef.current ?? lastRef.current;
    return seen !== null && isEmpty(seen.value);
  });
  const track = (value: V) => {
    lastRef.current = { value };
  };
  return { isFlagged, live: liveRef, track };
}
