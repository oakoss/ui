import {
  type Context,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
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
  RadioGroupContext,
  RadioGroupStateContext,
  SelectContext,
  SelectStateContext,
  TimeFieldContext,
  TimeFieldStateContext,
  useSlottedContext,
  type ValidationResult,
} from 'react-aria-components';

import {
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';
import { useMissingOnSubmit } from '#/hooks/use-missing-on-submit';
import { labelOr, missingResult } from '#/lib/value-missing';

// InputGroup's slots, named here so a group needn't install InputGroup.
type FieldProps = {
  end?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
  start?: ReactNode;
} & FieldMessages &
  ValidationProps;

type FieldValidation = {
  allowsCustomValue: boolean;
  isAria: boolean;
  isDisabled: boolean;
  isRequired: boolean;
};

type MissingField<S, T, E> = Readonly<{
  context: Context<ContextValue<T, E>>;
  defaultLabel: string;
  isEmpty: (state: S, validation: FieldValidation) => boolean;
  stateContext: Context<null | S>;
}>;

type ValidationProps = {
  allowsCustomValue?: boolean;
  isDisabled?: boolean;
  isRequired?: boolean;
  slot?: null | string;
  validationBehavior?: 'aria' | 'native';
};

type ValidationState = { updateValidation: (result: ValidationResult) => void };

const missingField = <
  S extends ValidationState,
  T extends ValidationProps,
  E extends Element,
>(
  field: MissingField<S, T, E>,
) => field;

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
    context: RadioGroupContext,
    defaultLabel: 'Select an option.',
    isEmpty: (state) => state.selectedValue === null,
    stateContext: RadioGroupStateContext,
  }),
  select: missingField({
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
  T extends ValidationProps,
  E extends Element,
  P extends FieldProps,
>(
  { context, defaultLabel, isEmpty, stateContext }: MissingField<S, T, E>,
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
  const validation = useFieldValidation(props, context);
  const report = (
    <ReportValueMissing
      fieldRef={fieldRef}
      isEmpty={isEmpty}
      requiredLabel={missingLabel}
      stateContext={stateContext}
      validation={validation}
    />
  );
  return {
    fieldRef,
    messages: {
      description,
      end,
      errorMessage: errorMessage ?? requiredMessage(errors, missingLabel),
      errors,
      label,
      start,
    },
    props,
    report,
  };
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
  requiredLabel,
  stateContext,
  validation,
}: {
  fieldRef: RefObject<HTMLElement | null>;
  isEmpty: MissingField<S, ValidationProps, Element>['isEmpty'];
  requiredLabel: string;
  stateContext: Context<null | S>;
  validation: FieldValidation;
}) {
  const state = use(stateContext);
  const { isAria, isDisabled, isRequired } = validation;
  const isMissing = useMissingOnSubmit(
    fieldRef,
    isRequired && !isDisabled && state !== null && isEmpty(state, validation),
  );
  useEffect(() => {
    // Native validation stores this as the input's pending result, so it's
    // sent only under aria.
    if (isAria)
      state?.updateValidation(missingResult(isMissing, requiredLabel));
  });
  return null;
}

// Resolves a field's validation mode, required and disabled the way React Aria
// does: its own prop, then its context, then a parent Form's mode.
function useFieldValidation<T extends ValidationProps, E extends Element>(
  props: ValidationProps,
  context: Context<ContextValue<T, E>>,
): FieldValidation {
  const own = useSlottedContext(context, props.slot);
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
    isRequired: props.isRequired ?? own?.isRequired ?? false,
  };
}
