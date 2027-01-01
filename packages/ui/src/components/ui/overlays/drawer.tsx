import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Button as AriaButton,
  Sheet as AriaSheet,
  SheetBackdrop as AriaSheetBackdrop,
  SheetContent as AriaSheetContent,
  SheetOverlay as AriaSheetOverlay,
  type SheetOverlayProps as AriaSheetOverlayProps,
  SheetTrigger as AriaSheetTrigger,
  type SheetTriggerProps as AriaSheetTriggerProps,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { OverlayButtons } from '#/components/ui/inputs/button';
import {
  DialogBody,
  DialogClose,
  type DialogCloseProps,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  dialogStrings,
  DialogTitle,
} from '#/components/ui/overlays/dialog';
import { useAnchoredDialog } from '#/hooks/use-held-focus';
import { useScrollContainer } from '#/hooks/use-scroll-region';
import { cn, defined } from '#/lib/cx';

const defaultStrings = { handleLabel: 'Change height' };

declare global {
  interface OakossUiStrings {
    drawer: typeof defaultStrings;
  }
}

const typed = 'input, textarea, [contenteditable=true]';

export type DrawerProps = {
  'aria-describedby'?: string | undefined;
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
  closeLabel?: string | undefined;
  // Names the handle, a button while the drawer has more than one height.
  handleLabel?: string | undefined;
  showCloseButton?: boolean | undefined;
  // Heights to stop at, above zero: pixels, or a string with its unit. The
  // drawer opens at the first.
  snapPoints?: readonly DrawerSnapPoint[] | undefined;
} & Omit<
  AriaSheetOverlayProps,
  | 'aria-describedby'
  | 'aria-label'
  | 'aria-labelledby'
  | 'children'
  | 'className'
  | 'position'
  | 'snapPoints'
  | 'swipeDirection'
  | 'UNSTABLE_deferUntilEntered'
  | 'UNSTABLE_overrideFocus'
>;

// React Aria takes any string, and one with no unit opens the drawer off
// screen.
export type DrawerSnapPoint =
  | `${number}${'%' | 'dvh' | 'em' | 'lvh' | 'px' | 'rem' | 'svh' | 'vh'}`
  | number;

export function Drawer({
  'aria-describedby': ariaDescribedby,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  children,
  className,
  closeLabel,
  handleLabel,
  showCloseButton = true,
  snapPoints,
  ...props
}: DrawerProps) {
  const heights = (snapPoints ?? []).map((point) => cappedHeight(point));
  return (
    <AriaSheetOverlay
      className="isolate z-(--z-modal) [&_[data-sheet-scroll]]:top-(--drawer-top)!"
      {...props}
      data-slot="drawer-overlay"
      snapPoints={heights}
    >
      <AriaSheetBackdrop
        // Tailwind drops keyframes no class uses; React Aria sets the timing.
        className="animate-drawer-backdrop bg-black/10 supports-backdrop-filter:backdrop-blur-xs"
        data-slot="drawer-backdrop"
        swipeAnimation="drawer-backdrop"
        swipeAnimationRange={{ end: 0 }}
      />
      <Panel
        className={cn(className)}
        closeLabel={closeLabel}
        handleLabel={handleLabel}
        heights={heights}
        names={{
          'aria-describedby': ariaDescribedby,
          'aria-label': ariaLabel,
          'aria-labelledby': ariaLabelledby,
        }}
        showCloseButton={showCloseButton}
      >
        {children}
      </Panel>
    </AriaSheetOverlay>
  );
}

export function DrawerBody({
  className,
  ...props
}: ComponentProps<typeof DialogBody>) {
  return (
    <DialogBody
      className={cn(
        '[@media(max-height:31.25rem)]:flex-none [@media(max-height:31.25rem)]:overflow-visible',
        className,
      )}
      data-slot="drawer-body"
      {...props}
    />
  );
}

export function DrawerClose(props: DialogCloseProps) {
  return <DialogClose data-slot="drawer-close" {...props} />;
}

export function DrawerDescription(
  props: ComponentProps<typeof DialogDescription>,
) {
  return <DialogDescription data-slot="drawer-description" {...props} />;
}

export function DrawerFooter({
  className,
  ...props
}: ComponentProps<typeof DialogFooter>) {
  return (
    <DialogFooter
      className={cn('mt-auto', className)}
      data-slot="drawer-footer"
      {...props}
    />
  );
}

export function DrawerHeader(props: ComponentProps<typeof DialogHeader>) {
  return <DialogHeader data-slot="drawer-header" {...props} />;
}

export function DrawerTitle(props: ComponentProps<typeof DialogTitle>) {
  return <DialogTitle data-slot="drawer-title" {...props} />;
}

export function DrawerTrigger(props: AriaSheetTriggerProps) {
  return <AriaSheetTrigger {...props} />;
}

// A snap point taller than the drawer counts as its full height, for React
// Aria's snapping and backdrop as well as the handle.
function cappedHeight(point: DrawerSnapPoint) {
  return `min(${typeof point === 'number' ? `${point}px` : point}, 100%)`;
}

function CloseButton({ label }: { label: string | undefined }) {
  const strings = useStrings('dialog', dialogStrings);
  return (
    <DrawerClose
      aria-label={label ?? strings.closeLabel}
      className="absolute end-4 top-4"
      size="icon-sm"
      variant="ghost"
    >
      <Icon.X />
    </DrawerClose>
  );
}

// Scrolls as a whole when there's no DrawerBody to scroll, or on a short
// screen. The bottom padding clears the home indicator and the keyboard.
function Contents({ children }: { children: ReactNode }) {
  const container = useScrollContainer<HTMLDivElement>({});
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-panel pb-[calc(max(var(--spacing-panel),env(safe-area-inset-bottom))+var(--sheet-scroll-padding-y,0px))]',
        'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
        'focus-visible:-outline-offset-3',
      )}
      {...container}
    >
      {children}
    </div>
  );
}

// What can't wait for the measuring: with no field the keyboard is going, and a
// shorter screen may grow back before it's measured.
function easeRoom(overlay: HTMLElement) {
  const before = panelOf(overlay)?.style.getPropertyValue('--drawer-screen');
  const screen = Math.min(pixels(before), screenOf(overlay));
  makeRoom(overlay, fieldIn(overlay) ? { screen } : { covered: 0, screen });
}

function fieldIn(overlay: HTMLElement) {
  return overlay.querySelector(`:focus:is(${typed})`);
}

function fitField(overlay: HTMLElement, field: Element | null) {
  const view = visualViewport;
  // Zooming in shrinks the view as a keyboard does.
  if (!field || !view || view.scale > 1) return;
  const seen = view.offsetTop + view.height;
  // Where the drawer is now, which is lower once it has slid back.
  const top = pixels(overlay.style.getPropertyValue('--drawer-top'));
  const bottom = top + document.documentElement.clientHeight - scrollY;
  // Safari floats its address over the last of what it calls visible.
  makeRoom(overlay, {
    covered: bottom > seen ? bottom - seen + 24 : 0,
    screen: screenOf(overlay),
  });
  showField(overlay, field, seen);
}

function Handle({
  label,
  stops,
}: {
  label: string | undefined;
  stops: RefObject<HTMLDivElement | null> | undefined;
}) {
  const strings = useStrings('drawer', defaultStrings);
  const pill = (
    <span aria-hidden className="h-1 w-10 rounded-full border-2 border-input" />
  );
  const className =
    'mx-auto flex h-6 w-16 shrink-0 items-center justify-center';
  return stops ? (
    <AriaButton
      aria-label={label ?? strings.handleLabel}
      className={cn(
        'relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-1/2',
        'outline-none focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
        'rounded-control focus-visible:-outline-offset-3',
        className,
      )}
      data-slot="drawer-handle"
      onPress={() => showNextStop(stops.current)}
    >
      {pill}
    </AriaButton>
  ) : (
    <div className={cn(className)} data-slot="drawer-handle">
      {pill}
    </div>
  );
}

function listen(
  overlay: HTMLElement,
  on: Record<'enter' | 'exit' | 'follow' | 'leave' | 'resize', () => void>,
) {
  const stop = new AbortController();
  const { signal } = stop;
  overlay.addEventListener('focusin', on.enter, { signal });
  overlay.addEventListener('focusout', on.leave, { signal });
  addEventListener('scroll', on.follow, { signal });
  visualViewport?.addEventListener('resize', on.resize, { signal });
  signal.addEventListener('abort', whenExiting(overlay, on.exit));
  return stop;
}

// Takes the place of React Aria's own room for the keyboard: what's covered, and
// however much the screen has grown since it was measured. A screen that grows,
// as a phone turned upright does, leaves the drawer below its edge for a moment,
// where React Aria would take it for swiped away. The drawer grows upward for
// the room, so its scroller moves by as much, but never while it closes, since
// that would stop the slide and leave it open.
function makeRoom(
  overlay: HTMLElement,
  { covered, screen }: { covered?: number; screen?: number },
) {
  const panel = panelOf(overlay);
  const drawer = overlay.querySelector('[data-slot=drawer]');
  const scroller = overlay.querySelector('[data-sheet-scroll]');
  if (!panel || !drawer || !scroller || overlay.matches('[data-exiting]'))
    return;
  const { bottom } = drawer.getBoundingClientRect();
  const { style } = panel;
  if (covered !== undefined) {
    style.setProperty('--drawer-covered', `${Math.round(covered)}px`);
  }
  if (screen !== undefined) {
    style.setProperty('--drawer-screen', `${screen}px`);
  }
  style.setProperty(
    '--sheet-scroll-padding-y',
    'calc(var(--drawer-covered) + max(0px, 100dvh - var(--drawer-screen)))',
  );
  const moved = drawer.getBoundingClientRect().bottom - bottom;
  if (Math.abs(moved) >= 1) scroller.scrollTop += moved;
}

// Moves the drawer to where the page has scrolled.
function moveDrawer(overlay: HTMLElement, transition: string) {
  const scroller = overlay.querySelector<HTMLElement>('[data-sheet-scroll]');
  if (scroller) scroller.style.transition = transition;
  overlay.style.setProperty('--drawer-top', `${scrollY}px`);
}

function Panel({
  children,
  className,
  closeLabel,
  handleLabel,
  heights,
  names,
  showCloseButton,
}: {
  closeLabel: string | undefined;
  handleLabel: string | undefined;
  heights: string[];
  names: Pick<
    DrawerProps,
    'aria-describedby' | 'aria-label' | 'aria-labelledby'
  >;
  showCloseButton: boolean;
} & Pick<DrawerProps, 'children' | 'className'>) {
  const stopsRef = useRef<HTMLDivElement>(null);
  const [hasHeights, setHasHeights] = useState(false);
  const dialogRef = useAnchoredDialog();
  useSteadyExit(stopsRef);
  useKeyboardRoom(stopsRef);
  return (
    <AriaSheet
      className={cn(
        'box-content flex max-h-[calc(100%-(--spacing(8)))] w-full flex-col rounded-t-panel border-t border-t-border bg-popover text-sm text-popover-foreground shadow-lg',
        className,
      )}
      data-slot="drawer-content"
      overscrollPadding
    >
      <Stops heights={heights} onMeasure={setHasHeights} ref={stopsRef} />
      <AriaSheetContent
        {...defined(names)}
        className="relative flex min-h-0 flex-col outline-none"
        data-slot="drawer"
        ref={dialogRef}
      >
        <Handle label={handleLabel} stops={hasHeights ? stopsRef : undefined} />
        <Contents>
          <OverlayButtons>{children}</OverlayButtons>
        </Contents>
        {showCloseButton ? <CloseButton label={closeLabel} /> : null}
      </AriaSheetContent>
    </AriaSheet>
  );
}

function panelOf(overlay: HTMLElement) {
  return overlay.querySelector<HTMLElement>('[data-slot=drawer-content]');
}

function pixels(value = '0px') {
  return Number(value.replace('px', ''));
}

// Holds the drawer where it is on the page, unless it's closing.
function placeDrawer(overlay: HTMLElement) {
  if (!overlay.matches('[data-exiting]')) {
    moveDrawer(overlay, 'none');
    makeRoom(overlay, { covered: 0, screen: screenOf(overlay) });
  }
  return scrollY;
}

// The scroller is two screens tall.
function screenOf(overlay: HTMLElement) {
  const scroller = overlay.querySelector<HTMLElement>('[data-sheet-scroll]');
  return (scroller?.offsetHeight ?? 0) / 2;
}

function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'instant'
    : 'smooth';
}

// Scrolls what's around a field that's hidden, by the keyboard or an edge of a
// box it's in, until it shows. One that's taller than the box stays put while
// it fills it.
function showField(overlay: Element, target: Element, seen: number) {
  const gap = 16;
  let box = target.parentElement;
  while (box && box !== overlay && !box.matches('[data-sheet-scroll]')) {
    const edge = box.getBoundingClientRect();
    const { bottom, top } = target.getBoundingClientRect();
    const below = bottom - Math.min(edge.bottom, seen);
    const above = top - edge.top;
    if (below > 0) {
      box.scrollTop += Math.max(0, Math.min(below + gap, above - gap));
    } else if (above < 0) {
      box.scrollTop += Math.min(0, Math.max(above - gap, below + gap));
    }
    box = box.parentElement;
  }
}

function showNextStop(stops: HTMLElement | null) {
  const byHeight = [...(stops?.children ?? [])].toSorted(
    (a, b) =>
      a.getBoundingClientRect().height - b.getBoundingClientRect().height,
  );
  const next =
    byHeight.find(
      (stop) => stop.getBoundingClientRect().bottom > innerHeight + 2,
    ) ?? byHeight[0];
  next?.firstElementChild?.scrollIntoView({
    behavior: scrollBehavior(),
    block: 'start',
  });
}

// The drawer slides back by itself, and the page follows unseen once the keyboard
// has gone: Safari resizes its toolbar as a page scrolls up, which threw the
// drawer past its place.
function slideBack(overlay: HTMLElement) {
  const isSmooth = scrollBehavior() === 'smooth';
  moveDrawer(overlay, isSmooth ? 'top 300ms ease-out' : 'none');
}

// A bar as tall as each height, full height included, so a height that moves
// resizes its bar. The mark at its end has a scroll margin that rests it at the
// bottom of the screen. The box is the one React Aria measures its own snap
// points in.
function Stops({
  heights,
  onMeasure,
  ref,
}: {
  heights: string[];
  onMeasure: (hasHeights: boolean) => void;
  ref: RefObject<HTMLDivElement | null>;
}) {
  useLayoutEffect(() => {
    const stops = [...(ref.current?.children ?? [])];
    const measure = () => {
      const sizes = stops.map((stop) => stop.getBoundingClientRect().height);
      onMeasure(Math.max(...sizes) - Math.min(...sizes) > 2);
    };
    const resizes = new ResizeObserver(measure);
    for (const stop of stops) resizes.observe(stop);
    measure();
    return () => resizes.disconnect();
  }, [heights, onMeasure, ref]);
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[100vh]"
      ref={ref}
    >
      {[...new Set([...heights, '100%'])].map((height) => (
        <div className="absolute top-0" key={height} style={{ height }}>
          <div className="absolute top-full scroll-mt-[100dvh]" />
        </div>
      ))}
    </div>
  );
}

// Keeps the focused field above the on-screen keyboard. An iPhone may scroll the
// page up for the keyboard or may not, and React Aria places the drawer by the
// page's scroll at whichever moment it renders. So the drawer holds its place on
// the page while someone types, and makes room for what the keyboard measurably
// covers once the page has settled.
function useKeyboardRoom(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const overlay = ref.current?.closest<HTMLElement>(
      '[data-slot=drawer-overlay]',
    );
    return overlay ? watchKeyboard(overlay) : undefined;
  }, [ref]);
}

// The drawer closes by scrolling off screen. React Aria scrolls what was focused
// last into view once the keyboard has gone, which can be on the way, and that
// brought the drawer back with nothing left to close it. So nothing else scrolls
// or snaps it once it's closing. One swiped away is already off screen, and a
// change to its scrolling would stop the swipe's own in Safari.
function useSteadyExit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const overlay = ref.current?.closest('[data-slot=drawer-overlay]');
    const scroller = ref.current?.closest<HTMLElement>('[data-sheet-scroll]');
    if (!overlay || !scroller) return () => null;
    const leave = () => {
      if (!overlay.matches('[data-exiting]') || scroller.scrollTop < 1) return;
      scroller.style.overflow = 'hidden';
      scroller.style.scrollSnapType = 'none';
      scroller.scrollTo({ behavior: scrollBehavior(), top: 0 });
    };
    // When an update takes focus from a button it disables, React puts back the
    // scroll around it, and Chrome drops the scroll under way.
    const resume = () => queueMicrotask(leave);
    overlay.addEventListener('focusout', resume);
    const stop = whenExiting(overlay, leave);
    return () => {
      overlay.removeEventListener('focusout', resume);
      stop();
    };
  }, [ref]);
}

// `top` is the page's scroll the drawer was placed at, to go back to if typing
// moved it.
function watchKeyboard(overlay: HTMLElement) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let top = placeDrawer(overlay);
  let hasTyped = false;
  const place = () => {
    hasTyped = false;
    top = placeDrawer(overlay);
  };
  // The page may still scroll for the keyboard, and the drawer come to rest.
  const measureSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (fieldIn(overlay)) fitField(overlay, fieldIn(overlay));
      else {
        if (hasTyped) scrollTo({ behavior: 'instant', top });
        place();
      }
    }, 200);
  };
  const enter = () => {
    hasTyped ||= fieldIn(overlay) !== null;
    if (fieldIn(overlay)) measureSoon();
  };
  const goBack = () => {
    if (hasTyped) scrollTo({ behavior: scrollBehavior(), top });
  };
  // Safari doesn't say which field focus moves to, so this looks once it has.
  const leave = () => {
    requestAnimationFrame(() => {
      const isDone = hasTyped && !fieldIn(overlay);
      if (isDone && !stop.signal.aborted) slideBack(overlay);
    });
  };
  // The keyboard only ever scrolls the page down; any other scroll is the app's.
  const follow = () => {
    if (fieldIn(overlay)) fitField(overlay, fieldIn(overlay));
    else if (!hasTyped || scrollY <= top) place();
  };
  const resize = () => {
    easeRoom(overlay);
    measureSoon();
  };
  const stop = listen(overlay, { enter, exit: goBack, follow, leave, resize });
  enter();
  return () => {
    stop.abort();
    clearTimeout(timer);
    if (hasTyped) scrollTo({ behavior: 'instant', top });
  };
}

function whenExiting(overlay: Element, act: () => void) {
  const exits = new MutationObserver(() => {
    if (overlay.matches('[data-exiting]')) act();
  });
  exits.observe(overlay, { attributeFilter: ['data-exiting'] });
  return () => exits.disconnect();
}
