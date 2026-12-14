import { type RefObject, useEffect, useState } from 'react';

import { useLatest } from '#/hooks/use-latest';
import { fieldForm, formControls, isSubmitAttempt } from '#/lib/form-controls';

// Whether the form's last submit attempt found the field missing, by
// `isMissing` read at the attempt, until a reset; an attempt that finds it
// filled clears it. See components.md.
export function useMissingAttempt(
  ref: RefObject<HTMLElement | null>,
  isMissing: () => boolean,
): boolean {
  const [isFlagged, setFlagged] = useState(false);
  const missing = useLatest(isMissing);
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
        setFlagged(missing.current());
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
  }, [missing, ref]);
  return isFlagged;
}

// Whether `isMissing` holds and the form's last submit attempt found it so.
export function useMissingOnSubmit(
  ref: RefObject<HTMLElement | null>,
  isMissing: boolean,
): boolean {
  return useMissingAttempt(ref, () => isMissing) && isMissing;
}
