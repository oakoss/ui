import {
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useLocale } from 'react-aria/I18nProvider';
import { mergeProps } from 'react-aria/mergeProps';
import { useFocusVisible } from 'react-aria/useFocusVisible';
import { useFocusWithin } from 'react-aria/useFocusWithin';
import { useHover } from 'react-aria/useHover';
import { useInteractOutside } from 'react-aria/useInteractOutside';
import { type KeyboardResult, useKeyboard } from 'react-aria/useKeyboard';
import { useToastRegion } from 'react-aria/useToast';

import { defined } from '#/lib/cx';

import type { ToastStore } from './toast-store';

import {
  closedStack,
  nextStackOpen,
  stackOpenView,
  stackToasts,
  toasterInset,
  type ToastItem,
} from './toast-core';

// Measures the inner part, which a collapsed stack never clips.
export function useToastHeight({
  inner,
  onHeight,
  outer,
}: {
  inner: RefObject<HTMLElement | null>;
  onHeight: (height: number) => void;
  outer: RefObject<HTMLElement | null>;
}) {
  const reportHeight = useEffectEvent(onHeight);
  useLayoutEffect(() => {
    const report = () => {
      const content = inner.current;
      const card = outer.current;
      if (!content || !card) return;
      const border = card.offsetHeight - card.clientHeight;
      reportHeight(content.offsetHeight + border);
    };
    report();
    const observer = new ResizeObserver(report);
    if (inner.current) observer.observe(inner.current);
    return () => {
      observer.disconnect();
    };
  }, [inner, outer]);
}

// Feeds the region's hover, focus, taps and Escape to the open state, and
// pauses the timers while a tap holds the stack open.
function useStackOpen(ref: RefObject<HTMLElement | null>, store: ToastStore) {
  const [state, send] = useReducer(nextStackOpen, closedStack);
  const view = stackOpenView(state);
  const { isFocusVisible } = useFocusVisible();
  const { hoverProps } = useHover({
    onHoverChange: (isHovering) => {
      send(isHovering ? 'hover' : 'unhover');
    },
  });
  const { focusWithinProps } = useFocusWithin({
    onFocusWithinChange: (isFocused) => {
      send(isFocused ? 'focus' : 'blur');
    },
  });
  useInteractOutside({
    isDisabled: !state.isTapped,
    onInteractOutside: () => {
      send('tapOutside');
    },
    ref,
  });
  useTapPause(view.pausesTimers, store);
  const props = {
    onFocus: (event: FocusEvent) => {
      if (event.target === event.currentTarget) return;
      send('focusToast');
      revealFocus(event.target);
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'Escape' && event.target === event.currentTarget) {
        send('escape');
      }
    },
    // A tap on a control presses it without opening the stack.
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'touch' && !isOnControl(event.target)) {
        send('tap');
      }
    },
  };
  return {
    ...view,
    props: mergeProps(hoverProps, focusWithinProps, props),
    // Keyboard and screen-reader focus can land on any toast, so the hidden
    // ones show; a click on a toast's button can't reach them.
    showsAll: view.showsAll && isFocusVisible,
  };
}

function useTapPause(isPaused: boolean, store: ToastStore) {
  useEffect(() => {
    if (isPaused) store.pause('tap');
    return () => {
      if (isPaused) store.resume('tap');
    };
  }, [isPaused, store]);
}

function useToastStack({
  isExpanded,
  items,
  ref,
  side,
  store,
  visible,
}: {
  isExpanded: boolean;
  items: readonly ToastItem[];
  ref: RefObject<HTMLElement | null>;
  side: 'bottom' | 'top';
  store: ToastStore;
  visible: number;
}) {
  const [heights, setHeights] = useState<ReadonlyMap<number, number>>(
    () => new Map(),
  );
  const open = useStackOpen(ref, store);
  const isOpen = isExpanded || open.isOpen;
  const onHeight = (instance: number, height: number) => {
    setHeights((current) => {
      if (current.get(instance) === height) return current;
      const shown = new Set(items.map((item) => item.instance));
      const next = new Map([...current].filter(([key]) => shown.has(key)));
      return next.set(instance, height);
    });
  };
  // React's type: emitted declarations can't name React Aria's DOMAttributes.
  const regionProps: HTMLAttributes<HTMLElement> = open.props;
  return {
    ...stackToasts({
      heights,
      isExpanded: isOpen,
      items,
      side,
      visible: open.showsAll ? Infinity : visible,
    }),
    isExpanded: isOpen,
    onHeight,
    regionProps,
  };
}

// Long past any exit transition: a toast whose exit never settles still goes.
const exitLimit = 1000;

export type SwipeDirection = 'down' | 'left' | 'right' | 'up';

type Point = Readonly<{ x: number; y: number }>;

type SwipeState = Readonly<{
  axis: 'x' | 'y' | undefined;
  offset: Point;
  start: Point;
  startTime: number;
}>;

export function useToastLifecycle(
  ref: RefObject<HTMLElement | null>,
  { isExiting, key }: ToastItem,
  store: ToastStore,
): { isEntering: boolean; keyboardProps: KeyboardResult['keyboardProps'] } {
  const isEntering = useEntering();
  useRemoveAfterExit(ref, isExiting, key, store);
  const { keyboardProps } = useKeyboard({
    onKeyDown: (event) => {
      if (event.key === 'Escape') store.close(key);
      else event.continuePropagation();
    },
  });
  return { isEntering, keyboardProps };
}

// The region scrolls when the stack is taller than the space it has, and is
// then a tab stop, so a keyboard can scroll it as well as Tab through it.
export function useToastRegionParts({
  isExpanded,
  items,
  label,
  side,
  store,
  visible,
}: {
  isExpanded: boolean;
  items: readonly ToastItem[];
  label: string | undefined;
  side: 'bottom' | 'top';
  store: ToastStore;
  visible: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stack = useToastStack({ isExpanded, items, ref, side, store, visible });
  const { regionProps } = useToastRegion(
    defined({ 'aria-label': label }),
    store,
    ref,
  );
  useVisibleViewport(ref);
  // Unmounting while hovered or focused never ends React Aria's pause.
  useEffect(
    () => () => {
      store.resumeAll();
    },
    [store],
  );
  const isScrollable = useOverflows(ref, stack.height + toasterInset);
  const merged: HTMLAttributes<HTMLElement> = mergeProps(
    regionProps,
    stack.regionProps,
    {
      'data-expanded': stack.isExpanded || undefined,
      'data-scrollable': isScrollable || undefined,
      ...(isScrollable && { tabIndex: 0 }),
    },
  );
  return { ref, regionProps: merged, stack };
}

// Touch and pen swipe a toast toward the stack's nearest edges; a mouse
// selects its text instead.
export function useToastSwipe({
  align,
  isDisabled,
  onSwipe,
  ref,
  side,
}: {
  align: 'center' | 'end' | 'start';
  isDisabled: boolean;
  onSwipe: () => void;
  ref: RefObject<HTMLElement | null>;
  side: 'bottom' | 'top';
}) {
  const { direction } = useLocale();
  const directions = swipeDirections({
    align,
    isRtl: direction === 'rtl',
    side,
  });
  const onSwipeRef = useCurrent(onSwipe);
  const cancelRef = useRef<(() => void) | null>(null);
  // A toast that closes or hides mid-swipe springs back, and its own
  // transitions run.
  useLayoutEffect(() => {
    if (!isDisabled) return;
    cancelRef.current?.();
    cancelRef.current = null;
  }, [isDisabled]);
  useEffect(
    () => () => {
      cancelRef.current?.();
    },
    [],
  );
  const onPointerDown = (event: PointerEvent) => {
    const element = ref.current;
    const isIgnored =
      isDisabled ||
      event.pointerType === 'mouse' ||
      !event.isPrimary ||
      cancelRef.current !== null ||
      isOnControl(event.target);
    if (!element || isIgnored) return;
    cancelRef.current = trackSwipe(element, event, directions, (out) => {
      cancelRef.current = null;
      if (out) onSwipeRef.current();
    });
  };
  return { onPointerDown };
}

// The visual viewport has no observer, so its own events drive this.
function followViewport(element: HTMLElement, viewport: VisualViewport) {
  const update = () => {
    placeInViewport(element, viewport);
  };
  update();
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  return () => {
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
  };
}

function placeInViewport(element: HTMLElement, viewport: VisualViewport) {
  if (viewport.scale > 1) return;
  const { height, offsetTop } = viewport;
  const below = Math.max(innerHeight - height - offsetTop, 0);
  element.style.setProperty('--toaster-viewport', `${String(height)}px`);
  element.style.setProperty('--toaster-top', `${String(offsetTop)}px`);
  element.style.setProperty('--toaster-bottom', `${String(below)}px`);
}

// Firefox leaves a toast that's nearly all in view where it is.
function revealFocus(element: Element) {
  if (element.matches(':focus-visible')) {
    element.scrollIntoView({ block: 'nearest' });
  }
}

// Follows one pointer until it lifts, and returns a cancel. The offset is set
// on the element, so a move doesn't render, and data-swiping holds
// transitions off until release.
function trackSwipe(
  element: HTMLElement,
  down: PointerEvent,
  directions: readonly SwipeDirection[],
  onRelease: (out: SwipeDirection | undefined) => void,
) {
  const view = element.ownerDocument.defaultView ?? globalThis;
  let state = startSwipe({ x: down.clientX, y: down.clientY }, down.timeStamp);
  const onMove = (move: globalThis.PointerEvent) => {
    if (move.pointerId !== down.pointerId) return;
    state = moveSwipe(state, { x: move.clientX, y: move.clientY }, directions);
    element.toggleAttribute('data-swiping', state.axis !== undefined);
    const { x, y } = state.offset;
    show(`translate(${String(x)}px, ${String(y)}px)`);
  };
  const show = (transform: string) => {
    element.style.setProperty('--toast-swipe', transform);
  };
  const onEnd = (end: globalThis.PointerEvent) => {
    if (end.pointerId !== down.pointerId) return;
    stop();
    const out =
      end.type === 'pointerup'
        ? endSwipe(state, end.timeStamp, directions)
        : undefined;
    show(out ? exitTransform(out, state.offset) : 'translate(0, 0)');
    onRelease(out);
  };
  const stop = () => {
    delete element.dataset.swiping;
    view.removeEventListener('pointermove', onMove);
    view.removeEventListener('pointerup', onEnd);
    view.removeEventListener('pointercancel', onEnd);
  };
  view.addEventListener('pointermove', onMove);
  view.addEventListener('pointerup', onEnd);
  view.addEventListener('pointercancel', onEnd);
  return () => {
    stop();
    show('translate(0, 0)');
  };
}

// A ref, not useEffectEvent: the tracker starts in onPointerDown, and React
// lets only effects call an Effect Event.
function useCurrent<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

// Entering styles hold for the first frame, so the transition has a start.
function useEntering() {
  const [isEntering, setIsEntering] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setIsEntering(false);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return isEntering;
}

// Whether the stack is taller than the region's room, from their heights
// rather than its scroll size, which the toasts' transforms change without a
// resize to report it.
function useOverflows(ref: RefObject<HTMLElement | null>, height: number) {
  const [room, setRoom] = useState(Infinity);
  useLayoutEffect(() => {
    const element = ref.current;
    return element ? watchRoom(element, setRoom) : undefined;
  }, [height, ref]);
  return room + 1 < height;
}

function useRemoveAfterExit(
  ref: RefObject<HTMLElement | null>,
  isExiting: boolean,
  key: string,
  store: ToastStore,
) {
  useEffect(() => {
    let isCancelled = false;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const finish = async (animations: Animation[]) => {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => {
          limit = setTimeout(resolve, exitLimit);
        }),
      ]);
      if (!isCancelled) store.remove(key);
    };
    if (isExiting) void finish(ref.current?.getAnimations() ?? []);
    return () => {
      isCancelled = true;
      clearTimeout(limit);
    };
  }, [isExiting, key, ref, store]);
}

// Keeps the region inside the visible viewport, above a phone's on-screen
// keyboard, through variables its classes read. Pinch zoom leaves it be.
function useVisibleViewport(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current;
    return element && visualViewport
      ? followViewport(element, visualViewport)
      : undefined;
  }, [ref]);
}

function watchRoom(element: HTMLElement, onRoom: (room: number) => void) {
  const measure = () => {
    onRoom(element.clientHeight);
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  return () => {
    observer.disconnect();
  };
}

export const swipeDistance = 45;
// A quick flick closes short of the distance, but not a tap's jitter.
const flickSpeed = 0.11;
const flickDistance = 10;

// The edge the toast leaves through, or undefined when it springs back.
export function endSwipe(
  state: SwipeState,
  endTime: number,
  directions: readonly SwipeDirection[],
): SwipeDirection | undefined {
  if (state.axis === undefined) return undefined;
  const delta = state.axis === 'x' ? state.offset.x : state.offset.y;
  const direction = directionOf(state.axis, delta);
  if (!directions.includes(direction)) return undefined;
  const distance = Math.abs(delta);
  const speed = distance / Math.max(endTime - state.startTime, 1);
  const isFlick = speed > flickSpeed && distance >= flickDistance;
  return isFlick || distance >= swipeDistance ? direction : undefined;
}

const controls = [
  'a',
  'button',
  'input',
  'label',
  'select',
  'summary',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="link"]',
].join(', ');

// Carries the toast on past where the finger let go, off that edge.
export function exitTransform(
  out: SwipeDirection,
  offset: Readonly<{ x: number; y: number }>,
) {
  const sign = out === 'left' || out === 'up' ? '-' : '+';
  return out === 'left' || out === 'right'
    ? `translate(calc(${String(offset.x)}px ${sign} 100%), 0)`
    : `translate(0, calc(${String(offset.y)}px ${sign} 100%))`;
}

// A press on a control presses it; React Aria's press handling stops most
// pointer events, but a pending button lets them through.
export function isOnControl(target: EventTarget | null) {
  return target instanceof Element && target.closest(controls) !== null;
}

// Locks to the axis of the first movement; a pull away from the allowed
// edges moves less the further it goes.
export function moveSwipe(
  state: SwipeState,
  point: Point,
  directions: readonly SwipeDirection[],
): SwipeState {
  const x = point.x - state.start.x;
  const y = point.y - state.start.y;
  if (x === 0 && y === 0 && state.axis === undefined) return state;
  const axis = state.axis ?? (Math.abs(x) > Math.abs(y) ? 'x' : 'y');
  const delta = axis === 'x' ? x : y;
  const pull = directionOf(axis, delta);
  const moved = directions.includes(pull) ? delta : resist(delta);
  return {
    ...state,
    axis,
    offset: axis === 'x' ? { x: moved, y: 0 } : { x: 0, y: moved },
  };
}

export function startSwipe(start: Point, startTime: number): SwipeState {
  return { axis: undefined, offset: { x: 0, y: 0 }, start, startTime };
}

// Toward the stack's nearest edges: its side, and the inline edge it's
// aligned to; a centered stack swipes only toward its side.
export function swipeDirections({
  align,
  isRtl,
  side,
}: {
  align: 'center' | 'end' | 'start';
  isRtl: boolean;
  side: 'bottom' | 'top';
}): readonly SwipeDirection[] {
  const vertical = side === 'bottom' ? 'down' : 'up';
  if (align === 'center') return [vertical];
  const isLeft = (align === 'start') !== isRtl;
  return [vertical, isLeft ? 'left' : 'right'];
}

function directionOf(axis: 'x' | 'y', delta: number): SwipeDirection {
  if (axis === 'x') return delta < 0 ? 'left' : 'right';
  return delta < 0 ? 'up' : 'down';
}

function resist(delta: number) {
  return delta / (1.5 + Math.abs(delta) / 20);
}
