import {
  type Context,
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  type ContextValue,
  FormContext,
  FormValidationContext,
  useSlottedContext,
  type ValidationResult,
} from 'react-aria-components';

import {
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';

// When a field's errors become visible under aria validation: as the value
// changes, once the user commits it, or only after a submit attempt.
export type ErrorTiming = 'change' | 'commit' | 'submit';

export const ErrorTimingContext = createContext<ErrorTiming | undefined>(
  undefined,
);

// How a field commits its value: a chosen value (a selection, a toggle, a
// NumberField's own commit) on change; a typed one when focus leaves the field
// after a change.
export type CommitOn = 'blur' | 'change';

// A DateRangePicker's server errors come under its startName and endName.
type GateProps<A extends unknown[]> = {
  endName?: string;
  isInvalid?: boolean;
  name?: string;
  onChange?: (...args: A) => void;
  startName?: string;
};

// The isInvalid and onChange a field passes React Aria so that, under aria
// validation, its errors wait for the timing; an isInvalid the consumer
// controls, or a server error from Form, keeps its own timing. See
// components.md.
export function useErrorGate<A extends unknown[]>(
  ref: RefObject<HTMLElement | null>,
  props: GateProps<A>,
  options: { commitOn: CommitOn; isAria: boolean; timing?: ErrorTiming },
) {
  const shown = useShown(ref, options);
  const serverErrors = use(FormValidationContext);
  const hasServerError = [props.name, props.startName, props.endName].some(
    (name) => name !== undefined && (serverErrors[name]?.length ?? 0) > 0,
  );
  const isHidden =
    options.isAria &&
    props.isInvalid === undefined &&
    !shown.isShown &&
    !hasServerError;
  return {
    isInvalid: isHidden ? false : props.isInvalid,
    onChange: chain(props.onChange, shown.markChanged),
  };
}

// Whether the form's last submit attempt found the field missing, by
// `isMissing` read at the attempt, until a reset; an attempt that finds it
// filled clears it. See components.md.
export function useMissingAttempt(
  ref: RefObject<HTMLElement | null>,
  isMissing: () => boolean,
): boolean {
  const [isFlagged, setFlagged] = useState(false);
  const isMissingNow = useEffectEvent(isMissing);
  useEffect(() => {
    const root = ref.current?.getRootNode() ?? document;
    // Read at each event: the form can mount or change after this effect.
    const isOwnForm = (event: Event) => {
      const form = ref.current && fieldForm(ref.current);
      if (!form) return false;
      return event.target === form || formControls(form).includes(event.target);
    };
    const attempt = (event: Event) => {
      if (isOwnForm(event) && isSubmitAttempt(event)) {
        setFlagged(isMissingNow());
      }
    };
    const reset = (event: Event) => {
      if (isOwnForm(event)) setFlagged(false);
    };
    const options = { capture: true };
    root.addEventListener('submit', attempt, options);
    root.addEventListener('invalid', attempt, options);
    root.addEventListener('reset', reset, options);
    return () => {
      root.removeEventListener('submit', attempt, options);
      root.removeEventListener('invalid', attempt, options);
      root.removeEventListener('reset', reset, options);
    };
  }, [ref]);
  return isFlagged;
}

// Whether `isMissing` holds and the form's last submit attempt found it so.
export function useMissingOnSubmit(
  ref: RefObject<HTMLElement | null>,
  isMissing: boolean,
): boolean {
  return useMissingAttempt(ref, () => isMissing) && isMissing;
}

function chain<A extends unknown[]>(
  handler: ((...args: A) => void) | undefined,
  before: () => void,
) {
  return (...args: A) => {
    before();
    handler?.(...args);
  };
}

function useCommit(ref: RefObject<HTMLElement | null>, commitOn: CommitOn) {
  const [isCommitted, setValue] = useState(false);
  const changed = useRef(false);
  const reset = useRef<Event | null>(null);
  useEffect(() => {
    const field = ref.current;
    const root = field?.getRootNode() ?? document;
    // Focus moving to another part of the field, such as a date segment, stays.
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget;
      const isInside = isNode(next) && field?.contains(next) === true;
      if (!isInside && commitOn === 'blur' && changed.current) setValue(true);
    };
    // React Aria restores the value through onChange in its own reset
    // listener, while this event is still dispatching; that change isn't the
    // user's.
    const onReset = (event: Event) => {
      if (!field || event.target !== fieldForm(field)) return;
      changed.current = false;
      setValue(false);
      reset.current = event;
    };
    // Typing a ComboBox's text calls onInputChange, not onChange.
    const input = () => {
      changed.current = true;
    };
    field?.addEventListener('focusout', leave);
    field?.addEventListener('input', input);
    root.addEventListener('reset', onReset, { capture: true });
    return () => {
      field?.removeEventListener('focusout', leave);
      field?.removeEventListener('input', input);
      root.removeEventListener('reset', onReset, { capture: true });
    };
  }, [commitOn, ref]);
  // A change made from outside the field, such as a date picked in its
  // popover, commits as it's made.
  const markChanged = () => {
    if ((reset.current?.eventPhase ?? 0) !== 0) return;
    changed.current = true;
    if (commitOn === 'change' || !hasFocusWithin(ref.current)) setValue(true);
  };
  return { isCommitted, markChanged };
}

function useShown(
  ref: RefObject<HTMLElement | null>,
  { commitOn, timing }: { commitOn: CommitOn; timing?: ErrorTiming },
) {
  const formTiming = use(ErrorTimingContext);
  const resolved = timing ?? formTiming ?? 'commit';
  const hasAttempt = useMissingAttempt(ref, () => true);
  const commit = useCommit(ref, commitOn);
  const isShown =
    resolved === 'change' ||
    hasAttempt ||
    (resolved === 'commit' && commit.isCommitted);
  return { isShown, markChanged: commit.markChanged };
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

// The form a field belongs to, from its first control's `form`, which follows
// the `form` attribute; the field may be the control. Select's form control is
// a hidden `select`.
export function fieldForm(field: Element): HTMLFormElement | null {
  const controls = 'input, select, textarea';
  const control = field.matches(controls)
    ? field
    : field.querySelector(controls);
  const form: unknown = control && Reflect.get(control, 'form');
  return isForm(form) ? form : field.closest('form');
}

// The form's controls, read through the prototype's getter, since a control
// named `elements` replaces the form's own property. See components.md.
export function formControls(form: HTMLFormElement): readonly unknown[] {
  const controls: unknown = Reflect.get(
    HTMLFormElement.prototype,
    'elements',
    form,
  );
  return isArrayLike(controls)
    ? Array.from({ length: controls.length }, (_, index) => controls[index])
    : [];
}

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

// How each Form reads whether its submit is running.
const pendingReaders = new WeakMap<HTMLFormElement, () => boolean>();

// Whether focus is on the field or inside it, in its document or shadow root.
export function hasFocusWithin(field: Element | null): boolean {
  const root = field?.getRootNode();
  const active = root && 'activeElement' in root ? root.activeElement : null;
  return isNode(active) && field?.contains(active) === true;
}

export function isDocumentOrShadow(node: Node): node is Document | ShadowRoot {
  return (
    node.nodeType === Node.DOCUMENT_NODE ||
    node.nodeType === Node.DOCUMENT_FRAGMENT_NODE
  );
}

// Whether Form reports the form's submit as running, so it blocks another.
// Only Form reports, so in any other form a submit is never blocked.
export function isFormPending(form: HTMLFormElement): boolean {
  return pendingReaders.get(form)?.() ?? false;
}

// Duck-typed, since `instanceof` fails for an element from another window.
export function isHTMLElement(value: unknown): value is HTMLElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    'dataset' in value &&
    'focus' in value
  );
}

// By shape, since a node in an iframe has that window's Node.
export function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && 'nodeType' in value;
}

const modifiers = new Set(['Alt', 'Control', 'Meta', 'Shift']);

// A modifier key alone, which a screen reader's commands send too, so it
// doesn't count as the user acting on the form.
export function isModifierPress(event: Event): boolean {
  return modifiers.has(String(Reflect.get(event, 'key')));
}

// Whether an event is an attempt to submit its form: any `invalid`, or a
// submit that isn't a `formNoValidate` one (Save draft) or one Form blocks.
export function isSubmitAttempt(event: Event): boolean {
  if (event.type === 'invalid') return true;
  const form = event.target;
  if (event.type !== 'submit' || !isForm(form)) return false;
  return !isUnvalidatedSubmit(event) && !isFormPending(form);
}

// Registers how Form reads its pending state; returns the release.
export function reportFormPending(
  form: HTMLFormElement,
  isPending: () => boolean,
): () => void {
  pendingReaders.set(form, isPending);
  return () => {
    if (pendingReaders.get(form) === isPending) pendingReaders.delete(form);
  };
}

function isArrayLike(value: unknown): value is ArrayLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'length' in value &&
    typeof value.length === 'number'
  );
}

function isForm(value: unknown): value is HTMLFormElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    'elements' in value &&
    'requestSubmit' in value
  );
}

function isUnvalidatedSubmit(event: Event): boolean {
  const submitter: unknown = Reflect.get(event, 'submitter');
  return (
    typeof submitter === 'object' &&
    submitter !== null &&
    'formNoValidate' in submitter &&
    submitter.formNoValidate === true
  );
}
