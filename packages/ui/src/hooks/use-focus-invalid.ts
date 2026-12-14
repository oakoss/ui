import { type RefObject, useEffect, useRef } from 'react';
import { type FormProps, setInteractionModality } from 'react-aria-components';

import { fieldForm, isHTMLElement, isSubmitAttempt } from '#/lib/form-controls';

export type FocusInvalidOptions = {
  isEnabled?: boolean;
  validationErrors?: FormProps['validationErrors'];
};

const invalid = '[data-invalid], [aria-invalid="true"]';

const modifiers = new Set(['Alt', 'Control', 'Meta', 'Shift']);

const tabbable = [
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'button',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"]):not(:disabled)`)
  .join(', ');

// After a submit attempt on the form, focuses its first visible invalid field
// once one shows, and again when `validationErrors` changes, until the user's
// next key or pointer press. See components.md.
export function useFocusInvalid(
  ref: RefObject<HTMLFormElement | null>,
  { isEnabled = true, validationErrors }: FocusInvalidOptions = {},
): void {
  const watchAgain = useRef<() => void>(undefined);
  useEffect(() => {
    const form = isEnabled ? ref.current : null;
    const watcher = form ? watchSubmits(form) : undefined;
    watchAgain.current = watcher?.again;
    return (
      watcher &&
      (() => {
        watchAgain.current = undefined;
        watcher.stop();
      })
    );
  }, [isEnabled, ref]);
  // By content, so an inline object, new every render, doesn't re-arm.
  const errorsKey = JSON.stringify(validationErrors ?? null);
  useEffect(() => {
    watchAgain.current?.();
  }, [errorsKey]);
}

function firstInvalidField(form: HTMLFormElement): Element | undefined {
  const root = form.getRootNode();
  if (!isDocumentOrShadow(root)) return undefined;
  return [...root.querySelectorAll(invalid)].find(
    (field) => fieldForm(field) === form && focusTarget(field) !== undefined,
  );
}

function focusField(field: Element) {
  const target = focusTarget(field);
  if (!target) return;
  setInteractionModality('keyboard');
  target.focus({ preventScroll: true });
  field.scrollIntoView({ block: 'nearest' });
}

// A radio group's enabled checked radio, a date's first empty segment, else
// the field's first control a Tab would reach, else its first enabled radio.
function focusTarget(field: Element): HTMLElement | undefined {
  return [
    ...(field.matches(tabbable) ? [field] : []),
    ...field.querySelectorAll(
      'input[type="radio"]:checked:not(:disabled), [role="spinbutton"][data-placeholder]',
    ),
    ...field.querySelectorAll(tabbable),
    // React Aria takes every unchecked radio out of the tab order.
    ...field.querySelectorAll('input[type="radio"]:not(:disabled)'),
  ].find(
    (element): element is HTMLElement =>
      isHTMLElement(element) && isShown(element),
  );
}

// Focuses the first invalid field at the next frame, or once one shows.
function focusWhenInvalid(form: HTMLFormElement, root: Node) {
  let observer: MutationObserver | undefined;
  let frame = 0;
  const stop = () => {
    observer?.disconnect();
    observer = undefined;
    cancelAnimationFrame(frame);
  };
  const check = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const field = firstInvalidField(form);
      if (!field) return;
      stop();
      focusField(field);
    });
  };
  const start = () => {
    stop();
    observer = new MutationObserver(check);
    observer.observe(root, {
      attributeFilter: ['aria-invalid', 'data-invalid'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    check();
  };
  return { start, stop };
}

function isDocumentOrShadow(node: Node): node is Document | ShadowRoot {
  return (
    node.nodeType === Node.DOCUMENT_NODE ||
    node.nodeType === Node.DOCUMENT_FRAGMENT_NODE
  );
}

function isShown(element: Element): boolean {
  return (
    element.checkVisibility({ visibilityProperty: true }) &&
    !element.closest('[aria-hidden="true"], [inert]')
  );
}

// Arms on a submit and disarms on the user's next key or pointer press, but
// not a modifier alone, which a screen reader's commands send too; `again`
// re-arms only if a submit came since that press.
function watchSubmits(form: HTMLFormElement) {
  const root = form.getRootNode();
  const focus = focusWhenInvalid(form, root);
  let isAttempted = false;
  const onSubmit = (event: Event) => {
    if (event.target !== form || !isSubmitAttempt(event)) return;
    isAttempted = true;
    focus.start();
  };
  const onInput = (event: Event) => {
    if (modifiers.has(String(Reflect.get(event, 'key')))) return;
    isAttempted = false;
    focus.stop();
  };
  const capture = { capture: true };
  root.addEventListener('submit', onSubmit, capture);
  root.addEventListener('keydown', onInput, capture);
  root.addEventListener('pointerdown', onInput, capture);
  return {
    again: () => {
      if (isAttempted) focus.start();
    },
    stop: () => {
      focus.stop();
      root.removeEventListener('submit', onSubmit, capture);
      root.removeEventListener('keydown', onInput, capture);
      root.removeEventListener('pointerdown', onInput, capture);
    },
  };
}
