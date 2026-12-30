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
  // Whether the drawer makes room for the on-screen keyboard, so all of it can
  // be scrolled to while typing. A short drawer with its fields at the end does
  // better without: the browser moves the page up for the field by itself.
  hasKeyboardRoom?: boolean | undefined;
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
  hasKeyboardRoom = true,
  showCloseButton = true,
  snapPoints,
  ...props
}: DrawerProps) {
  const heights = (snapPoints ?? []).map((point) => cappedHeight(point));
  return (
    <AriaSheetOverlay
      className={cn(
        'isolate z-(--z-modal)',
        !hasKeyboardRoom && '[&_[data-sheet-scroll]]:top-(--drawer-top)!',
      )}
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
        hasKeyboardRoom={hasKeyboardRoom}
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

function Panel({
  children,
  className,
  closeLabel,
  handleLabel,
  hasKeyboardRoom,
  heights,
  names,
  showCloseButton,
}: {
  closeLabel: string | undefined;
  handleLabel: string | undefined;
  hasKeyboardRoom: boolean;
  heights: string[];
  names: Pick<
    DrawerProps,
    'aria-describedby' | 'aria-label' | 'aria-labelledby'
  >;
  showCloseButton: boolean;
} & Pick<DrawerProps, 'children' | 'className'>) {
  const stopsRef = useRef<HTMLDivElement>(null);
  const [hasHeights, setHasHeights] = useState(false);
  usePagePan(stopsRef, !hasKeyboardRoom);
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

function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'instant'
    : 'smooth';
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

// Leaves the keyboard to the browser, which scrolls the page up until the field
// shows. React Aria places the drawer by the page's scroll whenever it renders,
// which would put it back down behind the keyboard, so its top holds still while
// someone types, and the page goes back there after. Any other scroll is the
// app's, which the drawer follows.
function usePagePan(ref: RefObject<HTMLElement | null>, isOn: boolean) {
  useLayoutEffect(() => {
    const overlay = ref.current?.closest<HTMLElement>(
      '[data-slot=drawer-overlay]',
    );
    if (!isOn || !overlay) return () => null;
    const { style } = overlay;
    const room = style.getPropertyValue('--sheet-scroll-padding-y');
    style.setProperty('--sheet-scroll-padding-y', '0px');
    const stop = watchPagePan(overlay);
    return () => {
      stop();
      style.setProperty('--sheet-scroll-padding-y', room);
    };
  }, [isOn, ref]);
}

function watchPagePan(overlay: HTMLElement) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let hasTyped = false;
  let top = 0;
  const pin = () => {
    hasTyped = false;
    top = scrollY;
    overlay.style.setProperty('--drawer-top', `${top}px`);
  };
  const isTyping = () => overlay.querySelector(`:focus:is(${typed})`) !== null;
  const enter = () => {
    hasTyped ||= isTyping();
  };
  // Safari doesn't say which field focus moves to, so this looks once it has.
  const leave = () => {
    requestAnimationFrame(() => {
      if (hasTyped && !signal.aborted && !isTyping()) {
        scrollTo({ behavior: scrollBehavior(), top });
      }
    });
  };
  // The keyboard only ever scrolls the page down.
  const follow = () => {
    if (!isTyping() && (!hasTyped || scrollY <= top)) pin();
  };
  // The keyboard has gone, or the phone has turned and the page may be shorter.
  const settle = () => {
    if (isTyping()) return;
    if (hasTyped) scrollTo({ behavior: 'instant', top });
    pin();
  };
  pin();
  enter();
  overlay.addEventListener('focusin', enter, { signal });
  overlay.addEventListener('focusout', leave, { signal });
  addEventListener('scroll', follow, { signal });
  visualViewport?.addEventListener('resize', settle, { signal });
  return () => {
    listeners.abort();
    if (hasTyped) scrollTo({ behavior: 'instant', top });
  };
}
