import {
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  Button as AriaButton,
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
  InputContext,
  NumberFieldStateContext,
  useSlottedContext,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import {
  fieldLayout,
  type FieldMessages,
  type Shortcut,
} from '#/components/ui/inputs/field';
import { Input, type InputSize } from '#/components/ui/inputs/input';
import { InputGroup } from '#/components/ui/inputs/input-group';
import {
  requiredFields,
  useRequiredValue,
} from '#/components/ui/inputs/report-value-missing';
import {
  type ErrorTiming,
  fieldForm,
  isSubmitAttempt,
} from '#/hooks/use-field-validation';
import { cn, cx, defined } from '#/lib/cx';

// React Aria reads its number back from the formatted text, and can't in the
// other notations, where "7K" comes back as 7, or in digits set apart from the
// locale; a locale sets its own with -u-nu-.
export type NumberFieldFormat = {
  notation?: 'standard' | undefined;
  numberingSystem?: never;
} & Omit<
  Intl.NumberFormatOptions,
  'compactDisplay' | 'notation' | 'numberingSystem'
>;

export type NumberFieldProps = {
  errorTiming?: ErrorTiming;
  formatOptions?: NumberFieldFormat;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaNumberFieldProps, 'children' | 'formatOptions'> &
  Shortcut<LayoutProps>;

export type NumberFieldStepperProps = {
  side?: 'end' | 'start';
  slot: 'decrement' | 'increment';
};

export type NumberFieldSteppers = 'end' | 'none' | 'split' | 'start';

type LayoutProps = {
  placeholder?: string | undefined;
  size?: InputSize | undefined;
  steppers?: NumberFieldSteppers;
} & FieldMessages;

export function NumberField({
  children,
  className,
  formatOptions,
  placeholder,
  size,
  steppers = 'split',
  ...props
}: NumberFieldProps) {
  const required = useRequiredValue(requiredFields.number, props);
  const control = (content: ReactNode) => (
    <InputForm form={props.form}>
      {content}
      <TrackTyped fieldRef={required.fieldProps.ref} liveRef={required.live} />
    </InputForm>
  );
  return (
    <AriaNumberField
      {...required.props}
      className={cx('group/number-field flex flex-col gap-2', className)}
      data-slot="number-field"
      {...required.fieldProps}
      {...defined({ formatOptions: readable(formatOptions) })}
    >
      {children === undefined
        ? fieldLayout(
            control(
              <NumberFieldGroup
                placeholder={placeholder}
                size={size}
                steppers={steppers}
              />,
            ),
            required.messages,
          )
        : required.layout(control(children))}
    </AriaNumberField>
  );
}

// The span keeps a stepper at a bound from fading the whole InputGroup.
export function NumberFieldStepper({
  side,
  slot,
}: NumberFieldStepperProps): ReactNode {
  const isStart =
    (side ?? (slot === 'decrement' ? 'start' : 'end')) === 'start';
  return (
    <span className="contents">
      <AriaButton
        className={cn(
          'bg-linear-to-b from-transparent to-transparent hover:from-current/8 hover:to-current/8 not-data-rac:active:from-current/12 not-data-rac:active:to-current/12 pressed:from-current/12 pressed:to-current/12',
          'flex aspect-square shrink-0 items-center justify-center self-stretch border-input text-muted-foreground outline-hidden transition-colors select-none hover:text-foreground disabled:cursor-not-allowed disabled:not-group-data-disabled/number-field:opacity-50 max-sm:min-w-11 forced-colors:disabled:text-[GrayText] forced-colors:disabled:not-group-data-disabled/number-field:opacity-100 [&>svg]:size-4',
          isStart ? 'border-e' : 'border-s',
        )}
        data-slot={`number-field-${slot}`}
        slot={slot}
      >
        {slot === 'decrement' ? (
          <Icon.Minus aria-hidden />
        ) : (
          <Icon.Plus aria-hidden />
        )}
      </AriaButton>
    </span>
  );
}

// React Aria gives `form` only to the hidden input that submits the number, so
// the browser would never check the visible one with the form it names.
function InputForm({
  children,
  form,
}: {
  children: ReactNode;
  form: string | undefined;
}) {
  const input = useSlottedContext(InputContext);
  return (
    <InputContext value={{ ...input, ...defined({ form }) }}>
      {children}
    </InputContext>
  );
}

// By attribute, since a control named noValidate replaces the form's property.
function isNativelyRequired(input: HTMLInputElement): boolean {
  return (
    input.required &&
    input.willValidate &&
    input.form?.hasAttribute('novalidate') === false
  );
}

function NumberFieldGroup({
  placeholder,
  size,
  steppers,
}: Omit<LayoutProps, keyof FieldMessages>) {
  return (
    <InputGroup className="overflow-hidden" size={size}>
      {steppers === 'split' || steppers === 'start' ? (
        <NumberFieldStepper side="start" slot="decrement" />
      ) : null}
      {steppers === 'start' ? (
        <NumberFieldStepper side="start" slot="increment" />
      ) : null}
      <Input
        className="tabular-nums"
        {...defined({ placeholder })}
        size={size}
      />
      {steppers === 'end' ? (
        <NumberFieldStepper side="end" slot="decrement" />
      ) : null}
      {steppers === 'split' || steppers === 'end' ? (
        <NumberFieldStepper side="end" slot="increment" />
      ) : null}
    </InputGroup>
  );
}

function readable(
  format: NumberFieldFormat | undefined,
): Intl.NumberFormatOptions | undefined {
  return (
    format && { ...format, notation: 'standard', numberingSystem: undefined }
  );
}

// The number typed so far, which the form submits before a blur or Enter
// commits it: a keyboard-shortcut attempt judges it, and empties the field when
// it's no number, such as "-", since the form sends an empty value then.
// Committing a typed number would clamp or snap it after the form has read it.
function TrackTyped({
  fieldRef,
  liveRef,
}: {
  fieldRef: RefObject<HTMLDivElement | null>;
  liveRef: RefObject<{ value: number } | null>;
}) {
  const state = use(NumberFieldStateContext);
  const readState = useEffectEvent(() => state);
  const stopPartial = useEffectEvent(useStopPartial(state?.inputValue));
  useLayoutEffect(() => {
    liveRef.current = state === null ? null : { value: state.numberValue };
  });
  useEffect(() => {
    const root = fieldRef.current?.getRootNode() ?? document;
    const commit = (event: Event) => {
      const field = fieldRef.current;
      const typed = readState();
      if (
        !field ||
        !typed ||
        event.target !== fieldForm(field) ||
        !isSubmitAttempt(event) ||
        !Number.isNaN(typed.numberValue)
      )
        return;
      // Digits React Aria can't read are a number the field was given.
      const hasDigit = /\p{Nd}/u.test(typed.inputValue);
      if (!hasDigit && typed.inputValue !== '') stopPartial(event);
      typed.commit(hasDigit ? undefined : '');
    };
    root.addEventListener('submit', commit, { capture: true });
    return () => {
      root.removeEventListener('submit', commit, { capture: true });
    };
  }, [fieldRef]);
  return null;
}

// The browser lets a required field through with a partial entry, since its
// text isn't empty. Stops that submit, then has the browser report the field
// once it's empty, which an app that holds the value may make it a moment
// later, unless the user types, leaves the field or submits first.
function useStopPartial(inputValue: string | undefined) {
  const inputRef = useSlottedContext(InputContext)?.ref;
  const readInput = () =>
    inputRef && 'current' in inputRef ? inputRef.current : null;
  const stoppedRef = useRef<HTMLInputElement>(null);
  const forget = () => {
    stoppedRef.current = null;
  };
  useEffect(() => {
    if (stoppedRef.current?.reportValidity() === false) {
      stoppedRef.current = null;
    }
  }, [inputValue]);
  return (event: Event) => {
    const input = readInput();
    if (!input || !isNativelyRequired(input)) return;
    event.preventDefault();
    event.stopPropagation();
    stoppedRef.current = input;
    // The stopped submit itself never gets as far as the form.
    input.form?.addEventListener('submit', forget, { once: true });
    for (const type of ['blur', 'input']) {
      input.addEventListener(type, forget, { once: true });
    }
  };
}
