import { type RefObject, useLayoutEffect } from 'react';

export function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'instant'
    : 'smooth';
}

// The drawer closes by scrolling off screen. React Aria scrolls what was focused
// last into view once the keyboard has gone, which can be on the way, and that
// brought the drawer back with nothing left to close it. So nothing else scrolls
// or snaps it once it's closing. One swiped away is already off screen, and a
// change to its scrolling would stop the swipe's own in Safari.
export function useSteadyExit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const overlay = ref.current?.closest('[data-slot=drawer-overlay]');
    const scroller = ref.current?.closest<HTMLElement>('[data-sheet-scroll]');
    const drawer = overlay?.querySelector('[data-slot=drawer]');
    if (!overlay || !scroller || !drawer) return () => null;
    // How far below the screen it goes on, as it does at a snap point.
    let openBelow = 0;
    const slide = () => {
      if (!overlay.matches('[data-exiting]') || scroller.scrollTop < 1) return;
      scroller.style.overflow = 'hidden';
      scroller.style.scrollSnapType = 'none';
      scroller.scrollTo({ behavior: scrollBehavior(), top: 0 });
    };
    const leave = () => {
      const { bottom, top } = drawer.getBoundingClientRect();
      // One swiped away is off screen already, so it comes back in full.
      openBelow = top < innerHeight - 1 ? bottom - innerHeight : 0;
      slide();
    };
    // Opened again on its way out. The scroll would still run to its end, where
    // React Aria closes the drawer.
    const comeBack = () => {
      const { bottom } = drawer.getBoundingClientRect();
      scroller.scrollBy({
        behavior: 'instant',
        top: bottom - innerHeight - openBelow,
      });
      scroller.style.overflow = 'hidden auto';
      scroller.style.scrollSnapType = 'y mandatory';
    };
    // When an update takes focus from a button it disables, React puts back the
    // scroll around it, and Chrome drops the scroll under way.
    const resume = () => queueMicrotask(slide);
    overlay.addEventListener('focusout', resume);
    const stop = whenExiting(overlay, leave, comeBack);
    return () => {
      overlay.removeEventListener('focusout', resume);
      stop();
    };
  }, [ref]);
}

export function whenExiting(
  overlay: Element,
  act: () => void,
  onReopen?: () => void,
) {
  const exits = new MutationObserver(() => {
    if (overlay.matches('[data-exiting]')) act();
    else onReopen?.();
  });
  exits.observe(overlay, { attributeFilter: ['data-exiting'] });
  return () => exits.disconnect();
}
