import { type RefObject, useEffect, useState } from 'react';

import { useLatest } from '#/hooks/use-latest';
import {
  fieldForm,
  formControls,
  isUnvalidatedSubmit,
} from '#/lib/form-controls';

// Whether `isMissing` holds and the last submit attempt on the form of `ref`'s
// group found it so, until the form resets. An attempt is a submit not by a
// `formNoValidate` button (Save draft), or any `invalid` on one of the form's
// controls (a blocked submit fires one, and so does `checkValidity()`); one
// that finds the field filled clears it, so clearing a value after a
// successful submit shows nothing. See components.md.
export function useMissingOnSubmit(
  ref: RefObject<HTMLElement | null>,
  isMissing: boolean,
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
      if (isOwnForm(event) && !isUnvalidatedSubmit(event)) {
        setFlagged(missing.current);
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
  return isFlagged && isMissing;
}
