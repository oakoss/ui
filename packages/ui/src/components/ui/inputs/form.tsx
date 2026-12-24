import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { mergeRefs } from 'react-aria';
import {
  Form as AriaForm,
  type FormProps as AriaFormProps,
  setInteractionModality,
} from 'react-aria-components';
import { useFormStatus } from 'react-dom';

import { FormPendingContext } from '#/components/ui/inputs/button';
import {
  type ErrorTiming,
  ErrorTimingContext,
  fieldForm,
  hasFocusWithin,
  isDocumentOrShadow,
  isFormPending,
  isHTMLOrSVGElement,
  isModifierPress,
  isSubmitAttempt,
  reportFormPending,
} from '#/hooks/use-field-validation';
import { cn, defined } from '#/lib/cx';

export type FocusInvalidOptions = {
  isEnabled?: boolean;
  validationErrors?: AriaFormProps['validationErrors'];
};

export type FormProps = {
  errorTiming?: ErrorTiming;
  focusInvalid?: boolean;
  isPending?: boolean;
  ref?: Ref<HTMLFormElement>;
} & AriaFormProps;

export function Form({
  children,
  className,
  errorTiming,
  focusInvalid = true,
  isPending,
  ref,
  validationErrors,
  ...props
}: FormProps) {
  // The hooks hold their own ref, so a function ref that changes every render
  // doesn't restart them between a submit and its errors.
  const formRef = useRef<HTMLFormElement>(null);
  const mergedRef = useMemo(() => mergeRefs(formRef, ref), [ref]);
  const pendingRef = useRef(false);
  const regionRef = useRef<HTMLDivElement>(null);
  useFocusInvalid(formRef, { isEnabled: focusInvalid, validationErrors });
  useAnnounceErrors(formRef, regionRef, {
    doesFocusInvalid: focusInvalid,
    isEnabled: props.validationBehavior === 'aria',
  });
  useNoSubmitWhilePending(formRef, pendingRef);
  return (
    <AriaForm
      data-slot="form"
      {...props}
      className={cn('flex flex-col gap-6', className)}
      ref={mergedRef}
      {...defined({ validationErrors })}
    >
      <FormPending
        hasAction={props.action !== undefined}
        isPending={isPending}
        pendingRef={pendingRef}
      >
        <ErrorTimingContext value={errorTiming}>{children}</ErrorTimingContext>
      </FormPending>
      <div
        aria-live="polite"
        className="sr-only"
        data-slot="form-announcer"
        ref={regionRef}
      />
    </AriaForm>
  );
}

export function FormActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-wrap items-center gap-3', className)}
      data-slot="form-actions"
      {...props}
    />
  );
}

function blockSubmitsWhilePending(
  form: HTMLFormElement,
  pendingRef: RefObject<boolean>,
) {
  const release = reportFormPending(form, () => pendingRef.current);
  // Stops bubble-phase handlers (React's onSubmit) and the default (the
  // browser's submit, React's action); capture-phase listeners still see it.
  const onSubmit = (event: Event) => {
    if (!isFormPending(form)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  form.addEventListener('submit', onSubmit, { capture: true });
  return () => {
    release();
    form.removeEventListener('submit', onSubmit, { capture: true });
  };
}

// Pending is `isPending`, else whether the form's own action runs, which only
// a child of the form can read; React's status also reports an outer form's
// action to a form with none. Its submit buttons follow it.
function FormPending({
  children,
  hasAction,
  isPending,
  pendingRef,
}: {
  children: ReactNode;
  hasAction: boolean;
  isPending: boolean | undefined;
  pendingRef: RefObject<boolean>;
}) {
  const status = useFormStatus();
  const isSubmitting = isPending ?? (hasAction && status.pending);
  useLayoutEffect(() => {
    pendingRef.current = isSubmitting;
  }, [isSubmitting, pendingRef]);
  return (
    <FormPendingContext value={isSubmitting}>{children}</FormPendingContext>
  );
}

// A pending submit button turns into `type="button"`, so Enter in a form with
// one text field would submit again while the first submit runs. A layout
// effect of Form's own, since a child's runs before the form's ref attaches.
function useNoSubmitWhilePending(
  ref: RefObject<HTMLFormElement | null>,
  pendingRef: RefObject<boolean>,
) {
  useLayoutEffect(() => {
    const form = ref.current;
    return form ? blockSubmitsWhilePending(form, pendingRef) : undefined;
  }, [pendingRef, ref]);
}

const invalid = '[data-invalid], [aria-invalid="true"]';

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
  const watchAgainRef = useRef<() => void>(undefined);
  useEffect(() => {
    const form = isEnabled ? ref.current : null;
    const watcher = form ? watchSubmits(form) : undefined;
    watchAgainRef.current = watcher?.again;
    return (
      watcher &&
      (() => {
        watchAgainRef.current = undefined;
        watcher.stop();
      })
    );
  }, [isEnabled, ref]);
  // By content, so an inline object, new every render, doesn't re-arm.
  const errorsKey = JSON.stringify(validationErrors ?? null);
  useEffect(() => {
    watchAgainRef.current?.();
  }, [errorsKey]);
}

function announce(region: HTMLElement, field: Element) {
  const lines = [labelText(field), field.querySelector(errorPart)]
    .map((part) => (typeof part === 'string' ? part : textOf(part)))
    .filter((line) => line !== '');
  // Emptied first, so the same error announced twice still reads as a change.
  region.replaceChildren();
  requestAnimationFrame(() => {
    region.replaceChildren(
      ...lines.map((line) => {
        const element = region.ownerDocument.createElement('p');
        element.textContent = line;
        return element;
      }),
    );
  });
}

// The form's first visible invalid field, in page order.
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
function focusTarget(field: Element): (Element & HTMLOrSVGElement) | undefined {
  return [
    ...(field.matches(tabbable) ? [field] : []),
    ...field.querySelectorAll(
      'input[type="radio"]:checked:not(:disabled), [role="spinbutton"][data-placeholder]',
    ),
    ...field.querySelectorAll(tabbable),
    // React Aria takes every unchecked radio out of the tab order.
    ...field.querySelectorAll('input[type="radio"]:not(:disabled)'),
  ].find(
    (element): element is Element & HTMLOrSVGElement =>
      isHTMLOrSVGElement(element) && isShown(element),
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

function isShown(element: Element): boolean {
  return (
    element.checkVisibility({ visibilityProperty: true }) &&
    !element.closest('[aria-hidden="true"], [inert]')
  );
}

// Announces a field that turns invalid while focus is elsewhere, since the
// user's screen reader has moved on. See components.md.
function useAnnounceErrors(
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
    if (isModifierPress(event)) return;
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

const errorPart = '[data-slot="field-error"]';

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
  if (!isHTMLOrSVGElement(copy)) return '';
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  return copy.textContent.replaceAll(/\s+/gu, ' ').trim();
}

// A field's root, the element that holds its error, as it gains data-invalid.
function turnedInvalid({ oldValue, target, type }: MutationRecord): Element[] {
  const isNew =
    type === 'attributes' && oldValue === null && isHTMLOrSVGElement(target);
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
    if (!field) return;
    // A real submit renders its errors before onSubmit hears of it.
    requestAnimationFrame(() => {
      if (attempt === 'none') announce(region, field);
    });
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
