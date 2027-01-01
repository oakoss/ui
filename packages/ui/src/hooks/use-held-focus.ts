import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from 'react';
import { PopoverContext, useSlottedContext } from 'react-aria-components';

type AnchorRef = null | RefObject<Element | null> | undefined;

const popupSelector = '[data-trigger], [role=dialog]';

// What each popup opened from, so a control can tell that focus in it is its own.
const anchorRefs = new WeakMap<Element, AnchorRef>();

// What a popup removed with focus in it opened from. React Aria gives focus back
// a moment later, and until then it's on the page.
const returningTo = new WeakMap<Document, AnchorRef>();

// Called from the popup's ref, and returns that ref's cleanup.
export function anchorPopup(popup: Element, anchorRef: AnchorRef) {
  anchorRefs.set(popup, anchorRef);
  return () => {
    const { ownerDocument: document } = popup;
    if (!popup.contains(document.activeElement)) return;
    returningTo.set(document, anchorRef);
    const controller = new AbortController();
    const forget = () => {
      returningTo.delete(document);
      controller.abort();
    };
    const options = { capture: true, signal: controller.signal };
    document.addEventListener('focusin', forget, options);
    document.addEventListener('pointerdown', forget, options);
  };
}

// A ref for a dialog, which React Aria places by nothing.
export function useAnchoredDialog() {
  const anchorRef = useSlottedContext(PopoverContext)?.triggerRef;
  return useCallback(
    (dialog: Element | null) =>
      dialog ? anchorPopup(dialog, anchorRef) : undefined,
    [anchorRef],
  );
}

// Closes a list, menu or calendar whose control turns disabled or read-only.
// React Aria leaves it open and takes the next pick.
export function useCloseWhenDisabled(
  isDisabled: boolean,
  isOpen: boolean,
  close: () => void,
) {
  const closeNow = useEffectEvent(close);
  useLayoutEffect(() => {
    if (isDisabled && isOpen) closeNow();
  }, [isDisabled, isOpen]);
}

// Whether a popup's control that was disabled in use, with focus on it or in
// its popup, still has to take focus: a browser drops focus from a disabled
// control, and Tab then starts over at the top of the page. It holds until
// focus moves elsewhere. This is settled while rendering, since Chrome blurs a
// control as it gets `disabled`, and React Aria saves on a Combobox's blur.
export function useHeldFocus(
  ref: RefObject<HTMLElement | null>,
  isDisabled: boolean,
): boolean {
  const [control, setControl] = useState<Element | null>(null);
  const [isHeld, setIsHeld] = useState(false);
  const [wasDisabled, setWasDisabled] = useState(isDisabled);
  if (isDisabled !== wasDisabled) {
    setWasDisabled(isDisabled);
    setIsHeld(isDisabled && control !== null && isInUse(control));
  }
  useLayoutEffect(() => {
    const element = ref.current;
    // Only a control that opens something, so others don't render twice.
    if (element?.hasAttribute('aria-expanded') === true) setControl(element);
  }, [ref]);
  const release = useEffectEvent(() => {
    setIsHeld(false);
  });
  const isHolding = isHeld && isDisabled;
  useEffect(() => {
    const control = ref.current;
    const stop =
      control && isHolding
        ? holdUntilLeft(control, () => {
            release();
          })
        : undefined;
    return () => stop?.();
  }, [isHolding, ref]);
  return isHolding;
}

function anchorOf(element: Element) {
  let popup: Element | null = element;
  while (popup && !anchorRefs.has(popup)) popup = popup.parentElement;
  return popup && anchorRefs.get(popup)?.current;
}

// The popup gives focus back as it closes, to the part that opened it. That
// part may be disabled too, as a date's segments are, so focus lost to the page
// goes to the control.
function holdUntilLeft(control: HTMLElement, onLeft: () => void) {
  const { ownerDocument: document } = control;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const leave = ({ target }: Event) => {
    if (!(target instanceof Element) || control.contains(target)) return;
    const popup = target.closest(popupSelector);
    // A dialog's button is held while the dialog is open.
    if (!popup || popup.contains(control)) onLeft();
  };
  document.addEventListener('focusin', leave, options);
  document.addEventListener('pointerdown', leave, options);
  control.addEventListener(
    'focusout',
    ({ relatedTarget }) => {
      // Switching windows blurs it too, and leaves it the active element.
      if (relatedTarget === null && document.activeElement !== control)
        onLeft();
    },
    options,
  );
  let frames = 60;
  const look = () => {
    const { activeElement, body } = document;
    if (activeElement === body || activeElement === null) {
      control.focus({ preventScroll: true });
    } else if (activeElement !== control && frames > 0) {
      frames -= 1;
      frame = requestAnimationFrame(look);
    }
  };
  let frame = requestAnimationFrame(look);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
  };
}

// Whether focus is on the control or in a popup it opened, however deep: a
// calendar's month list is in a popup of its own.
function isInUse(control: Element): boolean {
  const { activeElement, body } = control.ownerDocument;
  if (activeElement === control) return true;
  const isPicker = control.getAttribute('aria-haspopup') === 'dialog';
  let anchor =
    activeElement === null || activeElement === body
      ? returningTo.get(control.ownerDocument)?.current
      : anchorOf(activeElement);
  while (anchor) {
    // A date's calendar opens from the whole field, which can hold buttons with
    // popups of their own.
    if (anchor === control || (isPicker && anchor.contains(control)))
      return true;
    anchor = anchorOf(anchor);
  }
  // A popup placed by something else; its button points at it while it's open.
  const id = control.getAttribute('aria-controls');
  if (id === null || activeElement === null) return false;
  return activeElement.closest(`#${CSS.escape(id)}`) !== null;
}
