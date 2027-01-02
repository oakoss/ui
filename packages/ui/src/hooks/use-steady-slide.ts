import { type RefObject, useLayoutEffect } from 'react';

export function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'instant'
    : 'smooth';
}

// Scrolls a drawer to rest at one of its heights.
export function showStop(
  stop: Element | null | undefined,
  behavior: ScrollBehavior = scrollBehavior(),
) {
  stop?.firstElementChild?.scrollIntoView({ behavior, block: 'start' });
}

// The drawer closes by scrolling off screen. React Aria scrolls what was focused
// last into view once the keyboard has gone, which can be on the way, and that
// brought the drawer back with nothing left to close it. So nothing else scrolls
// or snaps it once it's closing. One swiped away is already off screen, and a
// change to its scrolling would stop the swipe's own in Safari.
export function useSteadySlide(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const overlay = ref.current?.closest('[data-slot=drawer-overlay]');
    const scroller = ref.current?.closest<HTMLElement>('[data-sheet-scroll]');
    const drawer = overlay?.querySelector('[data-slot=drawer]');
    if (!overlay || !scroller || !drawer) return () => null;
    // How far below the screen it goes on, as it does at a snap point.
    let openBelow = 0;
    const slide = (behavior: ScrollBehavior = scrollBehavior()) => {
      if (!overlay.matches('[data-exiting]') || scroller.scrollTop < 1) return;
      scroller.style.overflow = 'hidden';
      scroller.style.scrollSnapType = 'none';
      scroller.scrollTo({ behavior, top: 0 });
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
    const stop = whenExiting(overlay, leave, comeBack);
    const stopWatching = finishSlides(overlay, scroller, {
      enter: (behavior) => showStop(ref.current?.firstElementChild, behavior),
      exit: slide,
      isInPlace: () => isAtStop(ref.current),
    });
    return () => {
      stop();
      stopWatching();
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

// Anything that sets the scroll position, even to what it is, stops a slide with
// no end event, as React does when an update takes focus from a button it
// disables. React Aria waits for one, with the drawer neither open nor closable.
// So a slide that rests on the way starts again, unless a finger holds it. Once
// it rests a second time, it's put in place, and an opening one gets its end.
function finishSlides(
  overlay: Element,
  scroller: Element,
  slides: { isInPlace: () => boolean } & Record<
    'enter' | 'exit',
    (behavior: ScrollBehavior) => void
  >,
) {
  const controller = new AbortController();
  const isHeld = watchTouch(overlay, controller.signal);
  let frame = 0;
  let tries = 0;
  // Left alone on a loaded page, a slide was seen to rest 4 frames of 60 a second.
  const watch = (last: number, rest: { frames: number; since: number }) => {
    // Closed as it opens, it's both for a while.
    const isExiting = overlay.matches('[data-exiting]');
    // Scrolled elsewhere as it opens, it counts as open wherever it stops.
    const isOpen = !isExiting && !overlay.matches('[data-entering]');
    if (isOpen && (tries > 1 || slides.isInPlace())) return;
    const { scrollTop } = scroller;
    const now = performance.now();
    let next =
      scrollTop === last && !isHeld()
        ? { ...rest, frames: rest.frames + 1 }
        : { frames: 0, since: now };
    if (next.frames > 8 && now - next.since > 130) {
      next = { frames: 0, since: now };
      tries += 1;
      slides[isExiting ? 'exit' : 'enter'](
        tries > 1 ? 'instant' : scrollBehavior(),
      );
      if (!isExiting && tries > 1)
        scroller.dispatchEvent(new Event('scrollend'));
    }
    frame = requestAnimationFrame(() => watch(scrollTop, next));
  };
  const starts = new MutationObserver(() => {
    cancelAnimationFrame(frame);
    tries = 0;
    watch(scroller.scrollTop, { frames: 0, since: performance.now() });
  });
  starts.observe(overlay, {
    attributeFilter: ['data-entering', 'data-exiting'],
  });
  return () => {
    starts.disconnect();
    controller.abort();
    cancelAnimationFrame(frame);
  };
}

function isAtStop(stops: Element | null) {
  return [...(stops?.children ?? [])].some((stop) => {
    const { bottom } = stop.getBoundingClientRect();
    return Math.abs(bottom - innerHeight) < 2;
  });
}

// Whether a finger is on the overlay.
function watchTouch(overlay: Element, signal: AbortSignal) {
  let isHeld = false;
  const release = () => {
    isHeld = false;
  };
  const hold = ({ target }: Event) => {
    isHeld = true;
    // Where a touch ends, even if an update has removed it by then.
    target?.addEventListener('touchend', release, { signal });
    target?.addEventListener('touchcancel', release, { signal });
  };
  overlay.addEventListener('touchstart', hold, { passive: true, signal });
  return () => isHeld;
}
