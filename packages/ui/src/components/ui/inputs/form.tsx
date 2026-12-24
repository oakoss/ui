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
  canOpen,
  type ErrorTiming,
  ErrorTimingContext,
  fieldForm,
  hasFocusWithin,
  invalidControls,
  isClosing,
  isDocumentOrShadow,
  isFormPending,
  isHTMLOrSVGElement,
  isModifierPress,
  isShown,
  isSubmitAttempt,
  openSections,
  reportFormPending,
  textOf,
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
  onInvalid,
  ref,
  validationErrors,
  ...props
}: FormProps) {
  // The hooks hold their own ref, so a function ref that changes every render
  // doesn't restart them between a submit and its errors.
  const formRef = useRef<HTMLFormElement>(null);
  const mergedRef = useMemo(() => mergeRefs(formRef, ref), [ref]);
  const regionRef = useRef<HTMLDivElement>(null);
  const watcherRef = useWatchInvalid(
    formRef,
    { isEnabled: focusInvalid, ...defined({ validationErrors }) },
    { isAria: props.validationBehavior === 'aria', regionRef },
  );
  const pendingRef = useNoSubmitWhilePending(formRef);
  return (
    <AriaForm
      data-slot="form"
      {...props}
      className={cn('flex flex-col gap-6', className)}
      onInvalid={(event) => {
        onInvalid?.(event);
        watcherRef.current?.heard(event.nativeEvent);
      }}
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

// After a submit attempt, focuses the form's first invalid field, opening the
// closed sections around it, and again when `validationErrors` changes, until
// the user's next key or pointer press. See components.md.
export function useFocusInvalid(
  ref: RefObject<HTMLFormElement | null>,
  options: FocusInvalidOptions = {},
): void {
  useWatchInvalid(ref, options);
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
): RefObject<boolean> {
  const pendingRef = useRef(false);
  useLayoutEffect(() => {
    const form = ref.current;
    return form ? blockSubmitsWhilePending(form, pendingRef) : undefined;
  }, [ref]);
  return pendingRef;
}

// Shows or reads out the form's invalid fields (see watchInvalid). Only Form
// passes `reader`.
function useWatchInvalid(
  ref: RefObject<HTMLFormElement | null>,
  { isEnabled = true, validationErrors }: FocusInvalidOptions,
  reader?: { isAria: boolean; regionRef: RefObject<HTMLElement | null> },
) {
  const watcherRef = useRef<ReturnType<typeof watchInvalid>>(undefined);
  const regionRef = reader?.regionRef;
  const isAria = reader?.isAria === true;
  useEffect(() => {
    const form = isEnabled || regionRef ? ref.current : null;
    const region = regionRef?.current ?? undefined;
    const watcher = form
      ? watchInvalid(form, { doesFocus: isEnabled, region })
      : undefined;
    const stopCommits =
      form && region && isAria
        ? readCommitErrors(form, region, () => watcher?.isAttempted() === true)
        : undefined;
    watcherRef.current = watcher;
    return () => {
      watcherRef.current = undefined;
      watcher?.stop();
      stopCommits?.();
    };
  }, [isAria, isEnabled, ref, regionRef]);
  // By content, so an inline object, new every render, doesn't re-arm.
  const errorsKey = JSON.stringify(validationErrors ?? null);
  useEffect(() => {
    watcherRef.current?.again();
  }, [errorsKey]);
  return watcherRef;
}

const invalid = '[data-invalid], [aria-invalid="true"]';

// `hidden` too, for a section that was closing at the submit.
const errorMarks = ['aria-invalid', 'data-invalid', 'hidden'];

const tabbable = [
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'button',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"]):not(:disabled)`)
  .join(', ');

function announce(region: HTMLElement, field: Element) {
  const lines = [labelText(field), errorText(field)].filter(
    (line) => line !== '',
  );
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

// The browser's message for a control that shows none of its own, such as
// NativeSelect.
function errorText(field: Element): string {
  const shown = textOf(field.querySelector(errorPart));
  if (shown !== '' || !('validationMessage' in field)) return shown;
  return String(field.validationMessage);
}

function focusField(field: Element, opened: Element[]) {
  const target = focusTarget(field);
  if (!target) return;
  setInteractionModality('keyboard');
  target.focus({ preventScroll: true });
  const scroll = () => {
    if (hasFocusWithin(field)) field.scrollIntoView({ block: 'nearest' });
  };
  // A section still opening moves the field after an earlier scroll.
  const animations = opened.flatMap((section) => section.getAnimations());
  if (animations.length === 0) scroll();
  else {
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(
      scroll,
    );
  }
}

// A radio group's enabled checked radio, a date's first empty segment, else
// the field's first control a Tab would reach, else its first enabled radio.
function focusTarget(
  field: Element,
  isCandidate: (element: Element) => boolean = isShown,
): (Element & HTMLOrSVGElement) | undefined {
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
      isHTMLOrSVGElement(element) && isCandidate(element),
  );
}

// The form's invalid fields in page order, shown or not. When the browser
// blocked the submit, the controls it found invalid, since a field can keep an
// old error after its value is fixed; else the fields marked invalid.
function invalidFields(
  form: HTMLFormElement,
  { isBlocked, prevented }: Attempt,
): Element[] {
  const root = form.getRootNode();
  if (!isDocumentOrShadow(root)) return [];
  const marked = [...root.querySelectorAll(invalid)].filter(
    (field) => fieldForm(field) === form,
  );
  const isPrevented = (field: Element) =>
    [...prevented].some((control) => field.contains(control));
  const fields = isBlocked
    ? invalidControls(form)
        .filter((control) => !prevented.has(control))
        .map(
          (control) =>
            marked.find((field) => field.contains(control)) ?? control,
        )
    : marked.filter((field) => !isPrevented(field));
  return [...new Set(fields)].filter((field) => focusTarget(field, () => true));
}

const errorPart = '[data-slot="field-error"]';

type Attempt = {
  // Closed sections already asked to open, since asking again would close one.
  asked: Set<Element>;
  // Native validation blocked the submit; React Aria or the browser has
  // focused the first invalid field if it's visible.
  isBlocked: boolean;
  // One blocked submit fires `invalid` on every invalid control.
  isCollecting: boolean;
  isDone: boolean;
  // A section an app controls has had its moment to open.
  isLate: boolean;
  // Controls whose `invalid` event the app prevented, to handle them itself.
  prevented: Set<Element>;
};

type WatchOptions = { doesFocus: boolean; region: HTMLElement | undefined };

// Focuses the first field that can be shown, opening the sections around it.
// Stops at a section that's still closing, which can't open until it has, and
// at one the app may yet open.
function didShowFirst(form: HTMLFormElement, attempt: Attempt): boolean {
  const { asked, isBlocked, isLate } = attempt;
  for (const field of invalidFields(form, attempt)) {
    if (isClosing(field)) return false;
    if (!isReachable(field)) continue;
    if (isBlocked && isFocused(field)) return true;
    openSections(field, asked);
    if (focusTarget(field)) {
      focusField(field, [...asked]);
      return true;
    }
    if (!isLate) return false;
  }
  return false;
}

function isFocused(field: Element): boolean {
  return hasFocusWithin(field) && focusTarget(field) !== undefined;
}

function isOwnControl(form: HTMLFormElement, target: EventTarget | null) {
  return isHTMLOrSVGElement(target) && fieldForm(target) === form;
}

function isReachable(field: Element): boolean {
  return (
    focusTarget(field, (each) => isShown(each) || canOpen(each)) !== undefined
  );
}

// The field's name, from the first labelled element in it, without the
// required asterisk, which is hidden from screen readers. Only a field that
// has none falls back: to its control's or group's own `aria-label`, then its
// control's `<label>`.
function labelText(field: Element): string {
  const root = field.getRootNode();
  if (!isDocumentOrShadow(root)) return '';
  const first = (selector: string) =>
    field.matches(selector) ? field : field.querySelector(selector);
  const labelled = first('[aria-labelledby]')?.getAttribute('aria-labelledby');
  const text = (labelled?.split(/\s+/u) ?? [])
    .map((id) => textOf(root.querySelector(`#${CSS.escape(id)}`)))
    .filter((part) => part !== '')
    .join(' ');
  if (text !== '') return text;
  const named = first(
    ':is(input, select, textarea, [role="group"], [role="radiogroup"])[aria-label]:not([data-slot="input-group"], [data-slot="input-group-addon"] *)',
  );
  const label = [...root.querySelectorAll('label')].find(({ control }) =>
    field.contains(control),
  );
  return named?.getAttribute('aria-label') ?? textOf(label ?? null);
}

// Calls `onPress` on a key or pointer press, but not a modifier alone, which a
// screen reader's commands send too.
function listen(
  form: HTMLFormElement,
  {
    onBlocked,
    onPress,
    onSubmit,
  }: { onBlocked: () => void; onPress: () => void; onSubmit: () => void },
) {
  const root = form.getRootNode();
  const events = {
    invalid: (event: Event) => {
      if (isOwnControl(form, event.target)) onBlocked();
    },
    keydown: (event: Event) => {
      if (!isModifierPress(event)) onPress();
    },
    pointerdown: onPress,
    submit: (event: Event) => {
      if (event.target === form && isSubmitAttempt(event)) onSubmit();
    },
  };
  const listeners = Object.entries(events);
  for (const [name, listener] of listeners) {
    root.addEventListener(name, listener, { capture: true });
  }
  return () => {
    for (const [name, listener] of listeners) {
      root.removeEventListener(name, listener, { capture: true });
    }
  };
}

function newAttempt(isBlocked: boolean): Attempt {
  return {
    asked: new Set(),
    isBlocked,
    isCollecting: isBlocked,
    isDone: false,
    isLate: false,
    prevented: new Set(),
  };
}

// Insertions too, for a field that mounts already invalid after a submit.
function observe(
  form: HTMLFormElement,
  attributeFilter: string[],
  onChange: (records: MutationRecord[]) => void,
) {
  const observer = new MutationObserver(onChange);
  observer.observe(form.getRootNode(), {
    attributeFilter,
    attributeOldValue: true,
    childList: true,
    subtree: true,
  });
  return observer;
}

// Reads out a field that turns invalid after focus has left it, since the
// user's screen reader has moved on.
function readCommitErrors(
  form: HTMLFormElement,
  region: HTMLElement,
  isAttempted: () => boolean,
) {
  const observer = observe(form, ['data-invalid'], (records) => {
    const field = records
      .flatMap((record) => turnedInvalid(record))
      .find((each) => fieldForm(each) === form && !hasFocusWithin(each));
    if (!field || isAttempted()) return;
    // A real submit renders its errors before onSubmit hears of it.
    requestAnimationFrame(() => {
      if (!isAttempted()) announce(region, field);
    });
  });
  return () => {
    observer.disconnect();
  };
}

// Reads out the first field the user can get to, else the first, unless React
// Aria focused it, as it does a visible one even when Form is told not to.
function readOut(form: HTMLFormElement, attempt: Attempt, region: HTMLElement) {
  const fields = invalidFields(form, attempt);
  const field = fields.find((each) => isReachable(each)) ?? fields.at(0);
  if (field && !(attempt.isBlocked && isFocused(field)))
    announce(region, field);
}

// A field's root, the element that holds its error, as it gains data-invalid.
function turnedInvalid({
  attributeName,
  oldValue,
  target,
}: MutationRecord): Element[] {
  const isNew =
    attributeName === 'data-invalid' &&
    oldValue === null &&
    isHTMLOrSVGElement(target);
  return isNew &&
    Object.hasOwn(target.dataset, 'invalid') &&
    target.querySelector(errorPart)
    ? [target]
    : [];
}

// A field marks its error, and a section an app controls opens, a moment after
// a submit, so an error waits this long before it's read out instead of shown.
const readOutDelay = 150;

// Holds the submit attempt under way: at the next frame after each change, so
// errors arriving together are judged in page order, shows a field or, after a
// moment, reads one out.
function trackAttempt(
  form: HTMLFormElement,
  { doesFocus, region }: WatchOptions,
) {
  let attempt: Attempt | undefined;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const readLater = (current: Attempt) => {
    if (timer !== undefined) return;
    const delay = doesFocus || current.isBlocked ? readOutDelay : 0;
    timer = setTimeout(() => {
      if (current.isDone) return;
      // Its closing mutation checks again.
      if (
        doesFocus &&
        invalidFields(form, current).some((each) => isClosing(each))
      ) {
        timer = undefined;
        return;
      }
      current.isLate = true;
      current.isDone = !doesFocus || didShowFirst(form, current);
      if (region && (!doesFocus || !current.isDone))
        readOut(form, current, region);
    }, delay);
  };
  const check = () => {
    if (frame !== 0 || !attempt) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!attempt) return;
      attempt.isCollecting = false;
      if (attempt.isDone || invalidFields(form, attempt).length === 0) return;
      attempt.isDone = doesFocus && didShowFirst(form, attempt);
      if (!attempt.isDone) readLater(attempt);
    });
  };
  const begin = (next?: Attempt) => {
    clearTimeout(timer);
    timer = undefined;
    attempt = next;
    check();
  };
  return { begin, check, current: () => attempt };
}

// Shows the form's first invalid field after a submit attempt, once an error
// arrives, or reads it out when none can be shown or Form leaves focus alone.
// An attempt lasts until the user's next key or pointer press. See
// components.md.
function watchInvalid(form: HTMLFormElement, options: WatchOptions) {
  const { begin, check, current } = trackAttempt(form, options);
  const observer = observe(form, errorMarks, check);
  const stopListening = listen(form, {
    // A `useFocusInvalid` form's own handlers can't be heard, so it leaves
    // these to React Aria.
    onBlocked: () => {
      if (options.region && current()?.isCollecting !== true)
        begin(newAttempt(true));
    },
    onPress: () => {
      begin();
    },
    onSubmit: () => {
      begin(newAttempt(false));
    },
  });
  return {
    // For new `validationErrors`, if a submit came since the last press.
    again: () => {
      const attempt = current();
      if (!attempt || !options.doesFocus) return;
      const isBlocked = attempt.isBlocked && !attempt.isDone;
      begin({ ...attempt, isBlocked, isDone: false, isLate: false });
    },
    // After the app's own onInvalid.
    heard: ({ defaultPrevented, target }: Event) => {
      if (defaultPrevented && isHTMLOrSVGElement(target))
        current()?.prevented.add(target);
    },
    isAttempted: () => current() !== undefined,
    stop: () => {
      begin();
      observer.disconnect();
      stopListening();
    },
  };
}
