import { type RefObject, useEffect } from 'react';

import { firstInvalidField } from '#/hooks/use-focus-invalid';
import {
  fieldForm,
  isDocumentOrShadow,
  isHTMLElement,
  isModifierPress,
  isSubmitAttempt,
} from '#/lib/form-controls';

// Announces a field that turns invalid while focus is elsewhere, since the
// user's screen reader has moved on. See components.md.
export function useAnnounceErrors(
  formRef: RefObject<HTMLFormElement | null>,
  regionRef: RefObject<HTMLElement | null>,
  {
    doesFocusInvalid,
    isEnabled,
  }: { doesFocusInvalid: boolean; isEnabled: boolean },
): void {
  useEffect(() => {
    const form = formRef.current;
    const region = regionRef.current;
    return isEnabled && form && region
      ? watchErrors(form, region, doesFocusInvalid)
      : undefined;
  }, [doesFocusInvalid, formRef, isEnabled, regionRef]);
}

function announce(region: HTMLElement, field: Element) {
  const lines = [labelText(field), field.querySelector(errorPart)]
    .map((part) => (typeof part === 'string' ? part : textOf(part)))
    .filter((line) => line !== '');
  region.replaceChildren(
    ...lines.map((line) => {
      const element = region.ownerDocument.createElement('p');
      element.textContent = line;
      return element;
    }),
  );
}

const errorPart = '[data-slot="field-error"]';

function hasFocusWithin(field: Element) {
  const root = field.getRootNode();
  const active = 'activeElement' in root ? root.activeElement : null;
  return isHTMLElement(active) && field.contains(active);
}

// The field's name, from the first labelled element in it, without the
// required asterisk, which is hidden from screen readers.
function labelText(field: Element) {
  const root = field.getRootNode();
  if (!isDocumentOrShadow(root)) return '';
  const labelled = field.matches('[aria-labelledby]')
    ? field
    : field.querySelector('[aria-labelledby]');
  const ids = labelled?.getAttribute('aria-labelledby')?.split(/\s+/u) ?? [];
  return ids
    .map((id) => textOf(root.querySelector(`#${CSS.escape(id)}`)))
    .filter((text) => text !== '')
    .join(' ');
}

function listen(
  root: Node,
  observer: MutationObserver,
  {
    onPress,
    onSubmit,
  }: { onPress: (event: Event) => void; onSubmit: (event: Event) => void },
) {
  // Insertions too, for a field that mounts already invalid after a submit.
  observer.observe(root, {
    attributeFilter: ['data-invalid'],
    attributeOldValue: true,
    childList: true,
    subtree: true,
  });
  const capture = { capture: true };
  root.addEventListener('submit', onSubmit, capture);
  root.addEventListener('keydown', onPress, capture);
  root.addEventListener('pointerdown', onPress, capture);
  return () => {
    observer.disconnect();
    root.removeEventListener('submit', onSubmit, capture);
    root.removeEventListener('keydown', onPress, capture);
    root.removeEventListener('pointerdown', onPress, capture);
  };
}

function textOf(element: Element | null) {
  if (!element) return '';
  const copy = element.cloneNode(true);
  if (!isHTMLElement(copy)) return '';
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  return copy.textContent.replaceAll(/\s+/gu, ' ').trim();
}

// A field's root, the element that holds its error, as it gains data-invalid.
function turnedInvalid({ oldValue, target, type }: MutationRecord): Element[] {
  const isNew =
    type === 'attributes' && oldValue === null && isHTMLElement(target);
  return isNew &&
    Object.hasOwn(target.dataset, 'invalid') &&
    target.querySelector(errorPart)
    ? [target]
    : [];
}

function watchErrors(
  form: HTMLFormElement,
  region: HTMLElement,
  doesFocusInvalid: boolean,
) {
  const root = form.getRootNode();
  // From a submit attempt to the user's next key or pointer press. Form
  // focuses the first invalid field then; without focusInvalid, the first is
  // announced once, in page order, however its errors arrive.
  let attempt: 'announce' | 'none' | 'quiet' = 'none';
  let frame = 0;
  // At the next frame, so errors arriving together are judged in page order.
  const announceFirst = () => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const field = attempt === 'announce' ? firstInvalidField(form) : null;
      if (!field) return;
      attempt = 'quiet';
      announce(region, field);
    });
  };
  const observer = new MutationObserver((records) => {
    if (attempt === 'announce') announceFirst();
    if (attempt !== 'none') return;
    // A field that turns invalid while focused shows its own error.
    const field = records
      .flatMap((record) => turnedInvalid(record))
      .find((each) => fieldForm(each) === form && !hasFocusWithin(each));
    if (field) announce(region, field);
  });
  const onSubmit = (event: Event) => {
    if (event.target !== form || !isSubmitAttempt(event)) return;
    attempt = doesFocusInvalid ? 'quiet' : 'announce';
    announceFirst();
  };
  const onPress = (event: Event) => {
    if (!isModifierPress(event)) attempt = 'none';
  };
  const stopListening = listen(root, observer, { onPress, onSubmit });
  return () => {
    cancelAnimationFrame(frame);
    stopListening();
  };
}
