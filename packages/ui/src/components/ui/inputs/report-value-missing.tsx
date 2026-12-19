import {
  type Context,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useRef,
} from 'react';
import {
  CheckboxFieldContext,
  ComboBoxContext,
  ComboBoxStateContext,
  DateFieldContext,
  DateFieldStateContext,
  DatePickerContext,
  DatePickerStateContext,
  DateRangePickerContext,
  DateRangePickerStateContext,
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
  type ValidationResult,
} from 'react-aria-components';

import {
  useMissingAttempt,
  useMissingOnSubmit,
} from '#/hooks/use-error-timing';
import {
  type FieldRequirementProps,
  type FieldValidation,
  missingResult,
  type Requirement,
  type RequirementProps,
  useFieldRequirement,
} from '#/hooks/use-field-requirement';

type MissingField<S, T, E> = Readonly<{
  isEmpty: (state: S, validation: FieldValidation) => boolean;
  stateContext: Context<null | S>;
}> &
  Requirement<T, E>;

type ValidationState = { updateValidation: (result: ValidationResult) => void };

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
