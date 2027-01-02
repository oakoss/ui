import {
  type RefObject,
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';

// How tall the screen is, for anything in a drawer: its scroller is two screens
// tall. Zooming in on an iPhone shrinks `innerHeight`, and the drawer stays put.
export function screenOf(part: Element | null | undefined) {
  const overlay = part?.closest('[data-slot=drawer-overlay]');
  const scroller = overlay?.querySelector<HTMLElement>('[data-sheet-scroll]');
  return (scroller?.offsetHeight ?? 0) / 2;
}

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

// Keeps a drawer's slides whole, and closes one that was swiped away. `ref` is the
// box of its heights, in order. Returns what puts an open one back in place.
export function useSteadySlide(
  ref: RefObject<HTMLElement | null>,
  close: () => void,
) {
  const askToClose = useEffectEvent(close);
  const settleRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const overlay = ref.current?.closest('[data-slot=drawer-overlay]');
    const scroller = ref.current?.closest<HTMLElement>('[data-sheet-scroll]');
    const drawer = overlay?.querySelector('[data-slot=drawer]');
    if (!overlay || !scroller || !drawer) return () => null;
    const stopAtRest = () => findAtRest(ref.current);
    const exit = slideOut(overlay, scroller, drawer);
    const slides = finishSlides(overlay, scroller, {
      enter: (behavior) => showStop(ref.current?.firstElementChild, behavior),
      exit: exit.slide,
      isInPlace: () => stopAtRest() !== undefined,
    });
    let last: { stop?: Element | undefined; top?: number } = {};
    // Safari on an iPhone leaves the scroll as it was when the screen turns,
    // where other browsers snap. One that has moved since is on its way.
    settleRef.current = () => {
      const isUnmoved = scroller.scrollTop === last.top;
      if (isUnmoved && !stopAtRest())
        showStop(stopToShow(ref.current, last.stop), 'instant');
    };
    const stops = [
      exit.stop,
      slides.stop,
      noticeSwipes(overlay, scroller, {
        bringBack: () => {
          showStop(stopToShow(ref.current, last.stop));
          slides.watch();
        },
        close: () => askToClose(),
        isOffScreen: () =>
          drawer.getBoundingClientRect().top > screenOf(drawer),
        onRest: () => {
          const stop = stopAtRest() ?? last.stop;
          last = { stop, top: scroller.scrollTop };
        },
      }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [ref]);
  return useCallback(() => settleRef.current?.(), []);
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

function findAtRest(stops: Element | null) {
  const screen = screenOf(stops);
  return [...(stops?.children ?? [])].find((stop) => {
    const { bottom } = stop.getBoundingClientRect();
    return Math.abs(bottom - screen) < 2;
  });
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
  let [frame, tries] = [0, 0];
  const watch = (isStalled: () => boolean) => {
    // Closed as it opens, it's both for a while.
    const isExiting = overlay.matches('[data-exiting]');
    // Scrolled elsewhere as it opens, it counts as open wherever it stops.
    const isOpen = !isExiting && !overlay.matches('[data-entering]');
    if (isOpen && (tries > 1 || slides.isInPlace())) return;
    if (isStalled()) {
      tries += 1;
      slides[isExiting ? 'exit' : 'enter'](
        tries > 1 ? 'instant' : scrollBehavior(),
      );
      if (tries > 1) scroller.dispatchEvent(new Event('scrollend'));
    }
    frame = requestAnimationFrame(() => watch(isStalled));
  };
  const start = () => {
    cancelAnimationFrame(frame);
    tries = 0;
    watch(stallsOf(scroller, isHeld));
  };
  const starts = new MutationObserver(start);
  starts.observe(overlay, {
    attributeFilter: ['data-entering', 'data-exiting'],
  });
  return {
    stop: () => {
      starts.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
    },
    watch: start,
  };
}

// Closes a drawer that was swiped away, or brings it back if the app keeps it
// open. React Aria only looks for a swipe once it has seen the drawer come into
// view, from the edge of the screen. A browser counts touching that as in view,
// so one that stops at a partial height gives no sign of coming or going.
function noticeSwipes(
  overlay: Element,
  scroller: Element,
  on: Record<'bringBack' | 'close' | 'onRest', () => void> & {
    isOffScreen: () => boolean;
  },
) {
  const controller = new AbortController();
  const { signal } = controller;
  let hasAsked = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const isLeftOffScreen = () =>
    !overlay.matches('[data-entering], [data-exiting]') && on.isOffScreen();
  const ask = () => {
    if (!isLeftOffScreen()) return;
    if (!hasAsked) on.close();
    hasAsked = true;
    timer = setTimeout(() => {
      if (isLeftOffScreen()) on.bringBack();
    }, 50);
  };
  const rest = () => {
    clearTimeout(timer);
    if (on.isOffScreen()) {
      // React Aria may be about to ask.
      timer = setTimeout(ask, 50);
      return;
    }
    hasAsked = false;
    on.onRest();
  };
  const note = () => {
    hasAsked = true;
  };
  overlay.addEventListener('react-aria-sheet-close', note, { signal });
  scroller.addEventListener('scrollend', rest, { signal });
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}

// The drawer closes by scrolling off screen. React Aria scrolls what was focused
// last into view once the keyboard has gone, which can be on the way, and that
// brought the drawer back with nothing left to close it. So nothing else scrolls
// or snaps it once it's closing. One swiped away is already off screen, and a
// change to its scrolling would stop the swipe's own in Safari.
function slideOut(overlay: Element, scroller: HTMLElement, drawer: Element) {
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
    const screen = screenOf(drawer);
    openBelow = top < screen - 1 ? bottom - screen : 0;
    slide();
  };
  // Opened again on its way out. The scroll would still run to its end, where
  // React Aria closes the drawer.
  const comeBack = () => {
    const { bottom } = drawer.getBoundingClientRect();
    scroller.scrollBy({
      behavior: 'instant',
      top: bottom - screenOf(drawer) - openBelow,
    });
    scroller.style.overflow = 'hidden auto';
    scroller.style.scrollSnapType = 'y mandatory';
  };
  return { slide, stop: whenExiting(overlay, leave, comeBack) };
}

// Asked each frame, whether a slide has rested too long to be on its way. Left
// alone on a loaded page, one was seen to rest 4 frames of 60 a second.
function stallsOf(scroller: Element, isHeld: () => boolean) {
  let [last, frames, since] = [-1, 0, 0];
  return () => {
    const { scrollTop } = scroller;
    const now = performance.now();
    const isResting = scrollTop === last && !isHeld();
    frames = isResting ? frames + 1 : 0;
    if (!isResting) [last, since] = [scrollTop, now];
    if (frames <= 8 || now - since <= 130) return false;
    [frames, since] = [0, now];
    return true;
  };
}

// A height the app has taken away since leaves the first to go back to.
function stopToShow(stops: Element | null, last: Element | undefined) {
  return last?.isConnected === true ? last : stops?.firstElementChild;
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
