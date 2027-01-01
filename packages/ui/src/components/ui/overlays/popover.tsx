import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  Dialog as AriaDialog,
  type DialogProps as AriaDialogProps,
  OverlayArrow as AriaOverlayArrow,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
  composeRenderProps,
  OverlayTriggerStateContext,
  PopoverContext,
  useSlottedContext,
} from 'react-aria-components';

import { OverlayButtons } from '#/components/ui/inputs/button';
import {
  DialogBody,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/overlays/dialog';
import { anchorPopup } from '#/hooks/use-held-focus';
import { useFollowTrigger } from '#/hooks/use-overlay-open';
import { cn, defined } from '#/lib/cx';

export type PopoverContentProps = {
  children: ReactNode;
  className?: string;
  // Skips the fade out, during which its content still takes a press.
  closesAtOnce?: boolean | undefined;
  showArrow?: boolean;
} & Omit<AriaPopoverProps, 'children' | 'className'>;

export type PopoverProps = Omit<
  PopoverContentProps,
  'aria-describedby' | 'aria-label' | 'aria-labelledby' | 'isNonModal'
> &
  Pick<AriaDialogProps, 'aria-describedby' | 'aria-label' | 'aria-labelledby'>;

const panel = cn(
  'z-(--z-popover) flex w-72 origin-(--trigger-anchor-point) flex-col rounded-panel border border-transparent bg-popover p-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 transition duration-150 ease-out outline-none',
  'entering:scale-95 entering:opacity-0 exiting:scale-95 exiting:opacity-0',
  'placement-left:entering:translate-x-1 placement-right:entering:-translate-x-1 placement-top:entering:translate-y-1 placement-bottom:entering:-translate-y-1',
  'placement-left:exiting:translate-x-1 placement-right:exiting:-translate-x-1 placement-top:exiting:translate-y-1 placement-bottom:exiting:-translate-y-1',
);

export function Popover({
  'aria-describedby': ariaDescribedby,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  children,
  ...props
}: PopoverProps) {
  return (
    <PopoverContent {...props}>
      <AriaDialog
        {...defined({
          'aria-describedby': ariaDescribedby,
          'aria-label': ariaLabel,
          'aria-labelledby': ariaLabelledby,
        })}
        className="-mx-popover -my-1.5 flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-popover py-1.5 outline-none"
        data-slot="popover"
      >
        {children}
      </AriaDialog>
    </PopoverContent>
  );
}

export function PopoverBody({
  className,
  ...props
}: ComponentProps<typeof DialogBody>) {
  return (
    <DialogBody
      className={cn('-mx-popover -my-1.5 px-popover py-1.5', className)}
      {...props}
    />
  );
}

// The panel with no dialog inside, for a React Aria popover that brings its
// own content, as HoverCard does. `className` wins over conflicting classes.
export function PopoverContent({
  children,
  className,
  closesAtOnce = false,
  getTargetRect,
  offset,
  placement = 'bottom',
  showArrow = false,
  style,
  ...props
}: PopoverContentProps) {
  const context = useSlottedContext(PopoverContext, props.slot);
  const { elementRef, keepScroll, popupRef } = usePopup(
    props.triggerRef ?? context?.triggerRef,
  );
  const point = useMenuPoint(props);
  const measureTarget = useCallback(
    (target: Element) => {
      const rect = getTargetRect
        ? getTargetRect(target)
        : point && new DOMRect(point.x, point.y);
      correctOffsetTop();
      keepScroll();
      return rect;
    },
    [getTargetRect, keepScroll, point],
  );
  return (
    <AriaPopover
      className={cn(panel, className)}
      data-slot="popover-content"
      getTargetRect={measureTarget}
      offset={offset ?? (showArrow ? 12 : 8)}
      placement={placement}
      ref={popupRef}
      // Clears React Aria's inline z-index of 100000, so z-(--z-popover) applies.
      style={composeRenderProps(style, (value) => ({
        zIndex: undefined,
        ...value,
      }))}
      {...props}
    >
      {closesAtOnce ? <EndFade popupRef={elementRef} /> : null}
      {showArrow ? <PopoverArrow /> : null}
      <OverlayButtons>{children}</OverlayButtons>
    </AriaPopover>
  );
}

export function PopoverDescription(
  props: ComponentProps<typeof DialogDescription>,
) {
  return <DialogDescription data-slot="popover-description" {...props} />;
}

export function PopoverHeader({
  className,
  ...props
}: ComponentProps<typeof DialogHeader>) {
  return (
    <DialogHeader
      className={cn('gap-1', className)}
      data-slot="popover-header"
      {...props}
    />
  );
}

export function PopoverTitle({
  className,
  ...props
}: ComponentProps<typeof DialogTitle>) {
  return (
    <DialogTitle
      className={cn('text-sm', className)}
      data-slot="popover-title"
      {...props}
    />
  );
}

export function PopoverTrigger(props: ComponentProps<typeof DialogTrigger>) {
  return <DialogTrigger {...props} />;
}

// WebKit's offsetTop can disagree with the page's scroll while the page is zoomed
// or the on-screen keyboard is open, and React Aria 1.23 limits a popover's
// height by it, down to nothing. It measures the target right before it places
// the popover, so offsetTop is corrected for that one calculation, as in
// https://github.com/adobe/react-spectrum/pull/10892.
function correctOffsetTop() {
  const view = visualViewport;
  if (!view || !/AppleWebKit(?!.*Chrome)/u.test(navigator.userAgent)) return;
  // React Aria counts from the top of the page when zoomed, else of the screen.
  const scrolled =
    view.scale > 1 ? 0 : (document.scrollingElement?.scrollTop ?? 0);
  Object.defineProperty(view, 'offsetTop', {
    configurable: true,
    value: Math.max(0, view.pageTop - scrolled),
  });
  queueMicrotask(() => {
    Reflect.deleteProperty(view, 'offsetTop');
  });
}

// Inside the popover, so this runs before React Aria looks for a fade to wait
// for. Ending a fade is safe where removing it isn't: React Aria would wait for
// one cut short for good.
function EndFade({ popupRef }: { popupRef: RefObject<HTMLElement | null> }) {
  useLayoutEffect(() => {
    const popup = popupRef.current;
    // jsdom has no animations.
    if (popup?.dataset.exiting === undefined || !('getAnimations' in popup))
      return;
    for (const animation of popup.getAnimations()) {
      // One that never ends can't be finished.
      const { endTime } = animation.effect?.getComputedTiming() ?? {};
      if (endTime === Infinity) animation.cancel();
      else animation.finish();
    }
  });
  return null;
}

// Points down; rotated toward the trigger for the other placements.
function PopoverArrow() {
  return (
    <AriaOverlayArrow className="group" data-slot="popover-arrow">
      <svg
        aria-hidden="true"
        className="block size-3 fill-popover stroke-foreground/10 group-placement-left:-rotate-90 group-placement-right:rotate-90 group-placement-bottom:rotate-180 forced-colors:fill-[Canvas] forced-colors:stroke-[CanvasText]"
        viewBox="0 0 12 12"
      >
        <path d="M0 0 L6 6 L12 0" />
      </svg>
    </AriaOverlayArrow>
  );
}

// React Aria makes a popup as tall as the screen while it measures it, which
// moves what's scrolled to its end back up, and it restores only the scroll
// around the focused element. It measures the target during that time, so
// `keepScroll` finds what moved then and puts it back once it's done.
function useKeepScroll() {
  const topsRef = useRef(new Map<Element, number>());
  const watchScroll = useCallback((popup: HTMLElement) => {
    const tops = topsRef.current;
    const note = ({ target }: Event) => {
      if (target instanceof Element) tops.set(target, target.scrollTop);
    };
    popup.addEventListener('scroll', note, { capture: true });
    return () => {
      popup.removeEventListener('scroll', note, true);
      tops.clear();
    };
  }, []);
  const keepScroll = useCallback(() => {
    const moved = [...topsRef.current]
      .map(([element, top]) => ({ element, scrollTop: element.scrollTop, top }))
      .filter(({ element, scrollTop, top }) => {
        const end = element.scrollHeight - element.clientHeight;
        return top > end && scrollTop >= end - 1;
      });
    queueMicrotask(() => {
      for (const { element, scrollTop, top } of moved) {
        // Any other scroll is React Aria's own restore.
        if (element.scrollTop === scrollTop) element.scrollTop = top;
      }
    });
  }, []);
  return { keepScroll, watchScroll };
}

// Where a context menu was asked for. A popover that controls its own open state
// doesn't open there.
function useMenuPoint({
  defaultOpen,
  isOpen,
}: Pick<PopoverContentProps, 'defaultOpen' | 'isOpen'>) {
  const state = use(OverlayTriggerStateContext);
  return (isOpen ?? defaultOpen) === undefined ? state?.point : undefined;
}

function usePopup(triggerRef: Parameters<typeof useFollowTrigger>[0]) {
  const followRef = useFollowTrigger(triggerRef);
  const { keepScroll, watchScroll } = useKeepScroll();
  const elementRef = useRef<HTMLElement>(null);
  const popupRef = useCallback(
    (popup: HTMLElement | null) => {
      elementRef.current = popup;
      const stops = popup
        ? [anchorPopup(popup, triggerRef), followRef(popup), watchScroll(popup)]
        : [];
      return () => {
        for (const stop of stops) stop?.();
      };
    },
    [followRef, triggerRef, watchScroll],
  );
  return { elementRef, keepScroll, popupRef };
}
