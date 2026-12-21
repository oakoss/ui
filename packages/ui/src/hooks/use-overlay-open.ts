import { useEffect, useEffectEvent, useRef, useState } from 'react';

type OverlayOpenProps = {
  defaultOpen?: boolean | undefined;
  isDisabled?: boolean | undefined;
  isOpen?: boolean | undefined;
  onOpenChange?: ((isOpen: boolean) => void) | undefined;
};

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
