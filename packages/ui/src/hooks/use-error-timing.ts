import {
  createContext,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { FormValidationContext } from 'react-aria-components';

import {
  fieldForm,
  formControls,
  hasFocusWithin,
  isNode,
  isSubmitAttempt,
} from '#/lib/form-controls';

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
