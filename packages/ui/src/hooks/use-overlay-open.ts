import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

type OverlayOpenProps = {
  defaultOpen?: boolean | undefined;
  isDisabled?: boolean | undefined;
  isOpen?: boolean | undefined;
  onOpenChange?: ((isOpen: boolean) => void) | undefined;
};

// A ref for a popup that slides it along when its trigger moves. React Aria
// places a popup when something resizes, not when the trigger moves, and
// placing it again would lose the scroll position inside.
export function useFollowTrigger(
  triggerRef: null | RefObject<Element | null> | undefined,
) {
  return useCallback(
    (popup: HTMLElement | null) =>
      popup && triggerRef ? follow(popup, triggerRef) : undefined,
    [triggerRef],
  );
}

// React Aria's tooltip and preview triggers leave an open overlay open when
// isDisabled turns on, and PreviewTrigger still opens on keyboard focus while
// disabled. Owning the open state keeps a disabled overlay closed, reports
// that close through onOpenChange, and stops re-enabling from reopening it
// with state React Aria changed while it was disabled.
export function useOverlayOpen({
  defaultOpen = false,
  isDisabled = false,
  isOpen,
  onOpenChange,
}: OverlayOpenProps) {
  const [open, setOpen] = useState(defaultOpen && !isDisabled);
  const isShown = isOpen ?? open;
  const [wasDisabled, setWasDisabled] = useState(isDisabled);
  if (isDisabled !== wasDisabled) {
    setWasDisabled(isDisabled);
    if (isDisabled) setOpen(false);
  }
  // The shown state updates after the close is reported.
  const reportClose = useEffectEvent(() => onOpenChange?.(false));
  const shownRef = useRef(isShown && !isDisabled);
  useEffect(() => {
    if (isDisabled && shownRef.current) reportClose();
  }, [isDisabled]);
  useEffect(() => {
    shownRef.current = isShown && !isDisabled;
  });
  return {
    isDisabled,
    isOpen: !isDisabled && isShown,
    onOpenChange: (isNextOpen: boolean) => {
      if (isDisabled) return;
      // Already reported, so a handler that disables the trigger doesn't
      // trigger a second close.
      if (!isNextOpen) shownRef.current = false;
      setOpen(isNextOpen);
      onOpenChange?.(isNextOpen);
    },
  };
}

// Keeps the gap between the popup and its trigger as React Aria last placed it.
// No observer reports a move, so this looks once a frame until it's stopped.
function follow(popup: HTMLElement, triggerRef: RefObject<Element | null>) {
  // Fills the box the popup's sides count from, whatever makes it one, so a box
  // that moves or grows along with the trigger changes no gap.
  const box = popup.ownerDocument.createElement('div');
  box.ariaHidden = 'true';
  box.style.cssText =
    'position: absolute; inset: 0; visibility: hidden; pointer-events: none';
  popup.after(box);
  let placed = gapOf(triggerRef.current, popup, box);
  // React Aria clears the popup's sides before it places it, which no other
  // style change does.
  const placement = new MutationObserver((changes) => {
    if (changes.some(({ oldValue }) => !sidePattern.test(oldValue ?? ''))) {
      placed = gapOf(triggerRef.current, popup, box);
    }
  });
  placement.observe(popup, {
    attributeFilter: ['style'],
    attributeOldValue: true,
  });
  const look = () => {
    // Nothing while the trigger is unmounted, which leaves the popup in place.
    const gap = gapOf(triggerRef.current, popup, box);
    placed ??= gap;
    if (gap && placed) {
      const x = gap.x - placed.x;
      const y = gap.y - placed.y;
      if (Math.hypot(x, y) >= 0.5) slide(popup, x, y);
    }
    frame = requestAnimationFrame(look);
  };
  let frame = requestAnimationFrame(look);
  return () => {
    cancelAnimationFrame(frame);
    placement.disconnect();
    box.remove();
  };
}

const sidePattern = /(?:^|;\s*)(?:left|right):/u;

// From the popup's placed sides to the trigger, by its inline style rather than
// its own box, which its enter and exit transitions move.
function gapOf(trigger: Element | null, { style }: HTMLElement, box: Element) {
  if (!trigger) return null;
  const { left, top } = trigger.getBoundingClientRect();
  const edges = box.getBoundingClientRect();
  return {
    x:
      left -
      (style.left === ''
        ? edges.right - px(style.right)
        : edges.left + px(style.left)),
    y:
      top -
      (style.top === ''
        ? edges.bottom - px(style.bottom)
        : edges.top + px(style.top)),
  };
}

function px(value: string) {
  return Number(value.replace('px', ''));
}

// React Aria sets one side of each axis.
function slide({ style }: HTMLElement, x: number, y: number) {
  if (style.left === '') style.right = `${px(style.right) - x}px`;
  else style.left = `${px(style.left) + x}px`;
  if (style.top === '') style.bottom = `${px(style.bottom) - y}px`;
  else style.top = `${px(style.top) + y}px`;
}
