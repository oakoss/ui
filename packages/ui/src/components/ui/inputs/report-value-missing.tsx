import {
  type Context,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
} from 'react';
import {
  ComboBoxContext,
  ComboBoxStateContext,
  DateFieldContext,
  DateFieldStateContext,
  DatePickerContext,
  DatePickerStateContext,
  DateRangePickerContext,
  DateRangePickerStateContext,
  RadioGroupContext,
  RadioGroupStateContext,
  SelectContext,
  SelectStateContext,
  TimeFieldContext,
  TimeFieldStateContext,
  type ValidationResult,
} from 'react-aria-components';

import {
  type FieldRequirementProps,
  type FieldValidation,
  type Requirement,
  type RequirementProps,
  useFieldRequirement,
} from '#/hooks/use-field-requirement';
import { useMissingOnSubmit } from '#/hooks/use-missing-on-submit';
import { missingResult } from '#/lib/value-missing';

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
