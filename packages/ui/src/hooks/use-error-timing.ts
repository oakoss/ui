import {
  createContext,
  type RefObject,
  use,
  useEffect,
  useRef,
  useState,
} from 'react';
import { FormValidationContext } from 'react-aria-components';

import { useMissingAttempt } from '#/hooks/use-missing-on-submit';
import { fieldForm } from '#/lib/form-controls';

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

function chain<A extends unknown[]>(
  handler: ((...args: A) => void) | undefined,
  before: () => void,
) {
  return (...args: A) => {
    before();
    handler?.(...args);
  };
}

function hasFocus(field: HTMLElement | null) {
  const root = field?.getRootNode();
  const active = root && 'activeElement' in root ? root.activeElement : null;
  return isNode(active) && field?.contains(active) === true;
}

// By shape, since a field in an iframe has that window's Node.
function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && 'nodeType' in value;
}

function useCommit(ref: RefObject<HTMLElement | null>, commitOn: CommitOn) {
  const [isCommitted, setValue] = useState(false);
  const changed = useRef(false);
  useEffect(() => {
    const field = ref.current;
    const root = field?.getRootNode() ?? document;
    // Focus moving to another part of the field, such as a date segment, stays.
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget;
      const isInside = isNode(next) && field?.contains(next) === true;
      if (!isInside && commitOn === 'blur' && changed.current) setValue(true);
    };
    const reset = (event: Event) => {
      if (!field || event.target !== fieldForm(field)) return;
      changed.current = false;
      setValue(false);
    };
    // Typing a ComboBox's text calls onInputChange, not onChange.
    const input = () => {
      changed.current = true;
    };
    field?.addEventListener('focusout', leave);
    field?.addEventListener('input', input);
    root.addEventListener('reset', reset, { capture: true });
    return () => {
      field?.removeEventListener('focusout', leave);
      field?.removeEventListener('input', input);
      root.removeEventListener('reset', reset, { capture: true });
    };
  }, [commitOn, ref]);
  // A change made from outside the field, such as a date picked in its
  // popover, commits as it's made.
  const markChanged = () => {
    changed.current = true;
    if (commitOn === 'change' || !hasFocus(ref.current)) setValue(true);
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
