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
  FieldErrorContext,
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

import { useStrings } from '#/components/strings-provider';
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

// Each field's message for a missing value; TextareaField and InputOTP share
// textField's.
const defaultStrings = {
  checkbox: 'Check this box.',
  checkboxGroup: 'Select at least one option.',
  combobox: 'Select an option.',
  dateField: 'Enter a date.',
  datePicker: 'Enter a date.',
  dateRangePicker: 'Enter a date range.',
  fileField: 'Choose a file.',
  numberField: 'Enter a number.',
  radioGroup: 'Select an option.',
  searchField: 'Enter a value.',
  select: 'Select an option.',
  switch: 'Turn this on.',
  textField: 'Enter a value.',
  timeField: 'Enter a time.',
};

declare global {
  interface OakossUiStrings {
    required: typeof defaultStrings;
  }
}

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
  ref?: Ref<HTMLDivElement> | undefined;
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
  // Native validation keeps the browser's own, translated message unless
  // requiredLabel or a StringsProvider words it, or the field rewords it.
  rewordsNative?: boolean;
  string: keyof typeof defaultStrings;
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
  const wording = useRequiredLabel(requirement.string, requiredLabel);
  const own: Own<T> = useSlottedContext(requirement.context, rest.slot);
  const validation = useValidation(rest, own);
  const isReworded = requirement.rewordsNative === true || wording.isWorded;
  const gate = useErrorGate(fieldRef, gated(rest, own), {
    commitOn: requirement.commitOn ?? 'blur',
    isAria: validation.isAria,
    timing: errorTiming,
  });
  return {
    fieldRef,
    isReported: isReported(validation),
    layout: customLayout(isReworded ? wording.label : undefined),
    messages: {
      description,
      end,
      errorMessage:
        errorMessage ??
        (isReworded ? requiredMessage(errors, wording.label) : undefined),
      errors,
      label,
      start,
    },
    missingLabel: wording.label,
    own,
    props: { ...rest, ...gate },
    validation,
  };
}

// A missing value's message, and whether the app worded it, by prop or
// provider, rather than us.
export function useRequiredLabel(
  field: keyof typeof defaultStrings,
  requiredLabel: string | undefined,
) {
  const worded = labelOr(
    requiredLabel,
    useStrings('required', {})[field] ?? '',
  );
  return {
    isWorded: worded !== '',
    label: labelOr(worded, defaultStrings[field]),
  };
}

// For a custom layout, which has no other way to the default error's words.
function customLayout(label: string | undefined) {
  return (content: ReactNode) => (
    <WordedErrors label={label}>{content}</WordedErrors>
  );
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
    isEmpty: (state, { allowsCustomValue }) =>
      isNoSelection(state) && (!allowsCustomValue || state.inputValue === ''),
    stateContext: ComboBoxStateContext,
    string: 'combobox',
  }),
  dateField: missingField({
    context: DateFieldContext,
    isEmpty: isNullValue,
    stateContext: DateFieldStateContext,
    string: 'dateField',
  }),
  datePicker: missingField({
    context: DatePickerContext,
    isEmpty: isNullValue,
    stateContext: DatePickerStateContext,
    string: 'datePicker',
  }),
  // Missing either end, as a pair of required native inputs with one blank.
  dateRangePicker: missingField({
    context: DateRangePickerContext,
    isEmpty: ({ value }) => value.start === null || value.end === null,
    stateContext: DateRangePickerStateContext,
    string: 'dateRangePicker',
  }),
  radioGroup: missingField({
    commitOn: 'change',
    context: RadioGroupContext,
    isEmpty: (state) => state.selectedValue === null,
    stateContext: RadioGroupStateContext,
    string: 'radioGroup',
  }),
  select: missingField({
    commitOn: 'change',
    context: SelectContext,
    isEmpty: isNoSelection,
    stateContext: SelectStateContext,
    string: 'select',
  }),
  timeField: missingField({
    context: TimeFieldContext,
    isEmpty: isNullValue,
    stateContext: TimeFieldStateContext,
    string: 'timeField',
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
  const { fieldRef, isReported, missingLabel, validation, ...requirement } =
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
  const layout = (content: ReactNode) =>
    requirement.layout(withReport(content, report));
  const { messages, props } = requirement;
  return { fieldRef, layout, messages, props, report };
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

// Has the FieldError inside word a missing value as the field's own does, in
// place of the browser's message, which stays without a label.
function WordedErrors({
  children,
  label,
}: {
  children: ReactNode;
  label: string | undefined;
}) {
  const validation = use(FieldErrorContext);
  const isMissing = validation?.validationDetails.valueMissing === true;
  return (
    <FieldErrorContext
      value={
        isMissing && label !== undefined
          ? { ...validation, validationErrors: [label] }
          : validation
      }
    >
      {children}
    </FieldErrorContext>
  );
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
    isEmpty: isOff,
    string: 'checkbox',
  }),
  // A file field's value is how many files it has; see file-field.tsx. The browser's
  // message speaks of filling it out.
  file: requiredField({
    commitOn: 'change',
    context: TextFieldContext,
    isEmpty: isBlank,
    rewordsNative: true,
    string: 'fileField',
  }),
  number: requiredField({
    commitOn: 'change',
    context: NumberFieldContext,
    isEmpty: (value: number) => Number.isNaN(value),
    string: 'numberField',
  }),
  // Its value is the text typed, whatever date it is.
  partialDate: requiredField({
    context: TextFieldContext,
    isEmpty: isBlank,
    string: 'dateField',
  }),
  search: requiredField({
    context: SearchFieldContext,
    isEmpty: isBlank,
    string: 'searchField',
  }),
  // The browser's message speaks of a checkbox, so a switch rewords it.
  switch: requiredField({
    commitOn: 'change',
    context: SwitchFieldContext,
    isEmpty: isOff,
    rewordsNative: true,
    string: 'switch',
  }),
  text: requiredField({
    context: TextFieldContext,
    isEmpty: isBlank,
    string: 'textField',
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
    layout: required.layout,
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
