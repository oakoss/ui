import { setInteractionModality } from 'react-aria-components';

import {
  fieldForm,
  hasFocusWithin,
  invalidControls,
  isDocumentOrShadow,
  isHTMLOrSVGElement,
  isModifierPress,
  isSubmitAttempt,
} from '#/hooks/use-field-validation';

const invalid = '[data-invalid], [aria-invalid="true"]';

// `hidden` and `data-inert` too, for a section that was closing at the submit
// or a tab that opens after it.
const errorMarks = ['aria-invalid', 'data-inert', 'data-invalid', 'hidden'];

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

// Reads out a field that turns invalid after focus has left it, since the
// user's screen reader has moved on.
export function readCommitErrors(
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

// Shows the form's first invalid field after a submit attempt, once an error
// arrives, or reads it out when none can be shown or Form leaves focus alone.
// An attempt lasts until the user's next key or pointer press. See
// components.md.
export function watchInvalid(form: HTMLFormElement, options: WatchOptions) {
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

// A React Aria disclosure's closed panel, such as Accordion's, or the mounted
// panel of a tab that isn't selected. One on its way out is about to unmount.
const closedSection =
  ':is([hidden="until-found"], [data-slot="tabs-content"][data-inert]:not([data-exiting]))';

// Whether opening the closed sections around the element would show it.
function canOpen(element: Element): boolean {
  if (
    !element.closest(closedSection) ||
    getComputedStyle(element).visibility !== 'visible'
  )
    return false;
  const path: Element[] = [];
  for (let at: Element | null = element; at; at = at.parentElement) {
    if (!at.matches(closedSection)) path.push(at);
  }
  return path.every(
    (at) =>
      !at.matches('[inert], [aria-hidden="true"]') &&
      getComputedStyle(at).display !== 'none',
  );
}

// Whether a disclosure around the element is still animating closed, which
// can't be opened until it has. React Aria sizes only a disclosure's panel so.
function isClosing(element: Element): boolean {
  const closing = `[aria-hidden="true"][style*="--disclosure-panel-height"]:not(${closedSection})`;
  let panel = element.closest(closing);
  while (panel) {
    if (panel.getAnimations().length > 0) return true;
    panel = panel.parentElement?.closest(closing) ?? null;
  }
  return false;
}

// Whether the element is visible and not inert or hidden from screen readers.
function isShown(element: Element): boolean {
  return (
    element.checkVisibility({ visibilityProperty: true }) &&
    !element.closest('[aria-hidden="true"], [inert]')
  );
}

// Opens the closed sections around the element that `asked` doesn't hold yet,
// as the browser's find in page does: a disclosure answers `beforematch` by
// expanding at once. It doesn't bubble here, or an outer section would hear an
// inner one's and close. Outermost first.
function openSections(element: Element, asked: Set<Element>): Element[] {
  const sections: Element[] = [];
  let section = element.closest(closedSection);
  while (section) {
    if (!asked.has(section)) sections.unshift(section);
    section = section.parentElement?.closest(closedSection) ?? null;
  }
  for (const each of sections) {
    asked.add(each);
    each.dispatchEvent(new Event('beforematch'));
  }
  return sections;
}

// The element's text as a screen reader has it, without `aria-hidden` parts.
function textOf(element: Element | null): string {
  if (!element) return '';
  const copy = element.cloneNode(true);
  if (!isHTMLOrSVGElement(copy)) return '';
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  return copy.textContent.replaceAll(/\s+/gu, ' ').trim();
}
