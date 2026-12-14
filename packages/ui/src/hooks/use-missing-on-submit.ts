import { type RefObject, useEffect, useState } from 'react';

import { useLatest } from '#/hooks/use-latest';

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
      const element = ref.current;
      // Select's form control is a hidden `select`.
      const form =
        element?.querySelector<HTMLInputElement | HTMLSelectElement>(
          'input, select',
        )?.form ?? element?.closest('form');
      if (!form) return false;
      // The prototype's getter, since a control named `elements` replaces the
      // form's own property.
      const controls: unknown = Reflect.get(
        HTMLFormElement.prototype,
        'elements',
        form,
      );
      return (
        event.target === form ||
        (isArrayLike(controls) &&
          Array.prototype.includes.call(controls, event.target))
      );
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

function isArrayLike(value: unknown): value is ArrayLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'length' in value &&
    typeof value.length === 'number'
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
