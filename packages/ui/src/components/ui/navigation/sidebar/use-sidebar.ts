import {
  createContext,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useCookieState } from '#/hooks/use-cookie-state';
import { useMediaQuery } from '#/hooks/use-media-query';

export type SidebarCollapsible = 'icon' | 'none' | 'offcanvas';

export type SidebarContextValue = {
  isMobile: boolean;
  isOpen: boolean;
  isOpenMobile: boolean;
  setOpen: (isOpen: boolean) => void;
  setOpenMobile: (isOpen: boolean) => void;
  state: 'collapsed' | 'expanded';
  toggleSidebar: () => void;
};

export type SidebarLayout = {
  // A sidebar, or a group on the page, has set the colors the menu takes.
  hasColors: boolean;
  isIcon: boolean;
  side: SidebarSide;
};

export type SidebarSide = 'end' | 'start';

// What the parts share beyond the public state.
type Internals = {
  collapsible: SidebarCollapsible;
  keyboardShortcut: false | string;
  setCollapsible: (collapsible: SidebarCollapsible) => void;
  sidebarId: string;
  sidebarRef: RefObject<HTMLDivElement | null>;
} & SidebarContextValue;

type StateOptions = {
  defaultOpen: boolean;
  isOpen: boolean | undefined;
  keyboardShortcut: false | string;
  onOpenChange: ((isOpen: boolean) => void) | undefined;
  persistKey: false | string;
};

// A link a router or the isCurrent prop marks as the current page.
export const currentPage = '[aria-current]:not([aria-current=false])';

// The same width as Tailwind's `md` breakpoint, which the layout classes use.
export const mobileQuery = '(width < 48rem)';

const wrapperSlot = '[data-slot=sidebar-wrapper]';

export const SidebarContext = createContext<Internals | null>(null);

// Where a menu part sits; outside a sidebar it gets these defaults.
export const SidebarLayoutContext = createContext<SidebarLayout>({
  hasColors: false,
  isIcon: false,
  side: 'start',
});

// Once the user scrolls, presses or types in the sidebar, a current page that
// shows up later stays where it is.
export function useCurrentInView(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const container = ref.current;
    const observer = new ResizeObserver(() => {
      if (container && didRevealCurrent(container)) observer.disconnect();
    });
    const stop = () => observer.disconnect();
    const groups = container?.firstElementChild;
    if (groups) observer.observe(groups);
    container?.addEventListener('keydown', stop);
    container?.addEventListener('pointerdown', stop);
    container?.addEventListener('wheel', stop);
    return () => {
      observer.disconnect();
      container?.removeEventListener('keydown', stop);
      container?.removeEventListener('pointerdown', stop);
      container?.removeEventListener('wheel', stop);
    };
  }, [ref]);
}

// Focus can't stay in a sidebar that hides off-canvas or unmounts as the
// window narrows to a phone, so it moves to a trigger outside the sidebar, or
// leaves the page's controls if there's none. The panel is gone by the time
// its cleanup runs, so whether it held focus is tracked while it's mounted.
// The panel passes its own collapse mode, which the provider learns only after
// the panel's first effects run.
export function useFocusHandoff(collapsible: SidebarCollapsible) {
  const { sidebarRef, state } = useSidebarInternals();
  useLayoutEffect(() => {
    const sidebar = sidebarRef.current;
    if (
      state === 'collapsed' &&
      collapsible === 'offcanvas' &&
      sidebar?.contains(document.activeElement) === true
    ) {
      handOffFocus(sidebar, sidebar.closest(wrapperSlot));
    }
  }, [collapsible, sidebarRef, state]);
  useLayoutEffect(() => {
    const sidebar = sidebarRef.current;
    const wrapper = sidebar?.closest(wrapperSlot) ?? null;
    // A part can take focus as it mounts, before these listeners attach.
    let hasFocus = sidebar?.contains(document.activeElement) === true;
    const onFocusIn = () => {
      hasFocus = true;
    };
    // Focus lost to nothing, as when CSS hides the panel at a phone's width
    // before React unmounts it, still counts as the sidebar's.
    const onFocusOut = ({ relatedTarget }: FocusEvent) => {
      if (
        relatedTarget instanceof Node &&
        sidebar?.contains(relatedTarget) !== true
      ) {
        hasFocus = false;
      }
    };
    sidebar?.addEventListener('focusin', onFocusIn);
    sidebar?.addEventListener('focusout', onFocusOut);
    return () => {
      sidebar?.removeEventListener('focusin', onFocusIn);
      sidebar?.removeEventListener('focusout', onFocusOut);
      // Checked once the commit ends: a panel still in the page was only
      // re-run, as Strict Mode does, and focus the user moved stays put.
      queueMicrotask(() => {
        const focused = document.activeElement;
        const isStranded = focused === null || focused === document.body;
        if (hasFocus && isStranded && sidebar?.isConnected === false) {
          handOffFocus(sidebar, wrapper);
        }
      });
    };
  }, [sidebarRef]);
}

// Opens when a link becomes current, at once on mount; one that stays current,
// even moved, doesn't reopen a group the user closed.
export function useGroupExpanded(
  defaultExpanded: boolean | undefined,
  onExpandedChange: ((isExpanded: boolean) => void) | undefined,
) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [isExpanded, setIsExpanded] = useState(defaultExpanded ?? false);
  const [isInstant, setIsInstant] = useState(false);
  const isDetected = defaultExpanded === undefined;
  useLayoutEffect(() => {
    let previous = new Set<Element>();
    const open = (isMount: boolean) => {
      if (!isDetected || !element) return;
      const current = new Set(element.querySelectorAll(currentPage));
      // A loop rather than Set's isSubsetOf, which Safari 16 lacks.
      let isNew = false;
      for (const link of current) isNew ||= !previous.has(link);
      previous = current;
      if (!isNew) return;
      setIsInstant(isMount);
      setIsExpanded(true);
    };
    open(true);
    const observer = new MutationObserver(() => open(false));
    if (isDetected && element) {
      observer.observe(element, {
        attributeFilter: ['aria-current'],
        childList: true,
        subtree: true,
      });
    }
    return () => observer.disconnect();
  }, [element, isDetected]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsInstant(false));
    return () => cancelAnimationFrame(frame);
  }, [isInstant]);
  return {
    isExpanded,
    isInstant,
    setElement,
    setExpanded: (isNextExpanded: boolean) => {
      setIsExpanded(isNextExpanded);
      onExpandedChange?.(isNextExpanded);
    },
  };
}

// Cmd or Ctrl and the key toggle the sidebar, except with other modifiers,
// on key repeat and while typing, where Cmd+B is bold.
export function useShortcut({
  collapsible,
  keyboardShortcut,
  toggleSidebar,
}: Internals) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        collapsible === 'none' ||
        keyboardShortcut === false ||
        event.key.toLowerCase() !== keyboardShortcut.toLowerCase() ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        isEditable(event.target)
      ) {
        return;
      }
      event.preventDefault();
      toggleSidebar();
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, [collapsible, keyboardShortcut, toggleSidebar]);
}

export function useSidebar(): SidebarContextValue {
  return useSidebarInternals();
}

export function useSidebarInternals() {
  const context = use(SidebarContext);
  if (!context) throw new Error('useSidebar needs a SidebarProvider.');
  return context;
}

export function useSidebarLayout() {
  return use(SidebarLayoutContext);
}

export function useSidebarState({
  defaultOpen,
  isOpen: isOpenProp,
  keyboardShortcut,
  onOpenChange,
  persistKey,
}: StateOptions) {
  const isMobile = useMediaQuery(mobileQuery);
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [collapsible, setCollapsible] =
    useState<SidebarCollapsible>('offcanvas');
  const stored = useCookieState(persistKey, defaultOpen);
  const isOpen = isOpenProp ?? stored.value;
  const sidebarId = useId();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const shortcut =
    keyboardShortcut === false || keyboardShortcut.trim() === ''
      ? false
      : keyboardShortcut;
  const setOpen = useCallback(
    (isNextOpen: boolean) => {
      stored.setValue(isNextOpen);
      onOpenChange?.(isNextOpen);
    },
    [onOpenChange, stored],
  );
  return useMemo<Internals>(
    () => ({
      collapsible,
      isMobile,
      isOpen,
      isOpenMobile,
      keyboardShortcut: shortcut,
      setCollapsible,
      setOpen,
      setOpenMobile: setIsOpenMobile,
      sidebarId,
      sidebarRef,
      state: isOpen ? 'expanded' : 'collapsed',
      toggleSidebar: () =>
        isMobile ? setIsOpenMobile(!isOpenMobile) : setOpen(!isOpen),
    }),
    [collapsible, isMobile, isOpen, isOpenMobile, setOpen, shortcut, sidebarId],
  );
}

// Centers the current page once a group that opens for it has resized.
function didRevealCurrent(container: HTMLElement) {
  const item = container.querySelector(currentPage);
  if (!item) return true;
  const target = item.getBoundingClientRect();
  const box = container.getBoundingClientRect();
  // Still inside a closed or opening group, which clips it from the scroll.
  if (
    item.closest('[hidden], [aria-hidden=true]') ||
    target.bottom - box.top + container.scrollTop > container.scrollHeight
  ) {
    return false;
  }
  if (target.top < box.top || target.bottom > box.bottom) {
    container.scrollTop +=
      target.top - box.top - (box.height - target.height) / 2;
  }
  return true;
}

function handOffFocus(sidebar: HTMLElement, wrapper: Element | null) {
  const outside = [
    ...(wrapper?.querySelectorAll<HTMLElement>('[data-slot=sidebar-trigger]') ??
      []),
  ].find((trigger) => !sidebar.contains(trigger));
  if (outside) outside.focus();
  else if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select') !== null)
  );
}
