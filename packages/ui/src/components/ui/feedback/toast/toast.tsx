import {
  type CSSProperties,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { tv } from 'tailwind-variants/lite';

import { useStrings } from '#/components/strings-provider';
import { cn, defined } from '#/lib/cx';

import {
  announce,
  defaultToastDuration,
  defaultToastLimit,
  defaultToastVisible,
  toasterInset,
  type ToastItem,
} from './toast-core';
import {
  type ToastAnnounce,
  type ToastIcons,
  ToastItemView,
} from './toast-item';
import { type ToastStore, toastStore } from './toast-store';
import { useToastRegionParts } from './use-toast';

export { type ToastCloseReason, toasterInset, toastPeek } from './toast-core';
export { toast, ToastStore } from './toast-store';

export type ToasterMessages = {
  // React Aria's translated "Close" otherwise.
  close?: string;
  pending?: string;
  // React Aria's translated count ("2 notifications") otherwise.
  region?: (count: number) => string;
};

declare global {
  interface OakossUiStrings {
    // Optional, since each has a translated default: React Aria's, or the
    // Button's pendingLabel.
    toast?: ToasterMessages;
  }
}

export type ToasterPlacement = keyof typeof placements;

export type ToasterProps = {
  className?: string;
  // For toasts that don't set their own; never under 5 s.
  duration?: number;
  // Per intent, for toasts that don't set their own.
  icons?: ToastIcons;
  // Keeps the stack open, for toasts whose actions shouldn't hide behind
  // another; timers still run.
  isExpanded?: boolean;
  // Toasts kept at once, at least 1; past it the oldest closes.
  limit?: number;
  messages?: ToasterMessages;
  placement?: ToasterPlacement;
  store?: ToastStore;
  // Toasts the stack shows, at least 1; older ones wait behind it, their
  // timers held until they move up.
  visible?: number;
};

type ToastRegionProps = {
  className: string;
  icons: ToastIcons | undefined;
  isExpanded: boolean;
  items: readonly ToastItem[];
  messages: ToasterMessages | undefined;
  onAnnounce: ToastAnnounce;
  placement: ToasterPlacement;
  store: ToastStore;
  visible: number;
};

const placements = {
  'bottom center': { align: 'center', side: 'bottom' },
  'bottom end': { align: 'end', side: 'bottom' },
  'bottom start': { align: 'start', side: 'bottom' },
  'top center': { align: 'center', side: 'top' },
  'top end': { align: 'end', side: 'top' },
  'top start': { align: 'start', side: 'top' },
} as const;

// Clear of a phone's notch, home bar and on-screen keyboard, and full width
// on a phone. It clips its height only while it scrolls, so a toast sliding
// into place past its edge isn't cut off.
const styles = tv({
  base: [
    'outline-hidden focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
    'fixed z-(--z-toast) flex h-(--toaster-height) max-h-[calc(var(--toaster-viewport,100dvh)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-sm overflow-x-clip overscroll-contain px-[max(env(safe-area-inset-left),env(safe-area-inset-right))] focus-visible:-outline-offset-3 data-scrollable:overflow-x-hidden data-scrollable:overflow-y-auto max-sm:inset-x-0 max-sm:max-w-none',
  ],
  variants: {
    align: { center: 'inset-x-0 mx-auto', end: 'end-0', start: 'start-0' },
    // The stack scrolls from its edge: column-reverse starts a bottom
    // stack's scroll at the bottom.
    side: {
      bottom:
        'bottom-[max(env(safe-area-inset-bottom),var(--toaster-bottom,0px))] flex-col-reverse',
      top: 'top-[max(env(safe-area-inset-top),var(--toaster-top,0px))] flex-col',
    },
  },
});

// React leaves an undefined custom property unset, so toasts behind keep their
// own height until the front one is measured.
type RegionStyle = CSSProperties &
  Record<'--toast-front-height', string | undefined> &
  Record<'--toaster-height', string>;

// Renders the store's toasts. It sits on the body, like React Aria's
// overlays, so an open modal never hides it.
export function Toaster({
  className,
  duration = defaultToastDuration,
  icons,
  isExpanded = false,
  limit = defaultToastLimit,
  messages,
  placement = 'bottom end',
  store = toastStore,
  visible = defaultToastVisible,
}: ToasterProps) {
  const { isClient, items } = useStoreItems(store);
  const politeRef = useRef<HTMLDivElement>(null);
  const assertiveRef = useRef<HTMLDivElement>(null);
  useConnectedStore(store, { duration, limit, visible });

  if (!isClient) return null;
  const onAnnounce: ToastAnnounce = (message, priority) => {
    const region = priority === 'high' ? assertiveRef : politeRef;
    announce(region.current, message);
  };
  // The live regions stay mounted, so later toasts reach regions screen
  // readers already watch.
  return createPortal(
    <div data-react-aria-top-layer="" data-slot="toast-portal">
      <div aria-live="polite" className="sr-only" ref={politeRef} role="log" />
      <div
        aria-live="assertive"
        className="sr-only"
        ref={assertiveRef}
        role="log"
      />
      {items.length > 0 ? (
        <ToastRegion
          className={cn(styles(placements[placement]), className)}
          icons={icons}
          isExpanded={isExpanded}
          items={items}
          messages={messages}
          onAnnounce={onAnnounce}
          placement={placement}
          store={store}
          visible={visible}
        />
      ) : null}
    </div>,
    document.body,
  );
}

function isFalse() {
  return false;
}

function isTrue() {
  return true;
}

function subscribeNever() {
  return () => {
    // Nothing to unsubscribe.
  };
}

// Blank, so React Aria words the region.
const defaultStrings = { region: () => '' };

// A landmark only while it holds toasts, so F6 never stops on an empty one.
function ToastRegion(props: ToastRegionProps) {
  const { className, icons, items, placement, store } = props;
  const own = defined({ ...props.messages });
  const messages = { ...useStrings('toast', defaultStrings), ...own };
  const { align, side } = placements[placement];
  const { ref, regionProps, stack } = useToastRegionParts({
    isExpanded: props.isExpanded,
    items,
    label: messages.region(items.length),
    side,
    store,
    visible: props.visible,
  });
  const style: RegionStyle = {
    '--toast-front-height':
      stack.frontHeight > 0 ? `${String(stack.frontHeight)}px` : undefined,
    '--toaster-height': `${String(stack.height + toasterInset)}px`,
  };
  return (
    <div
      {...regionProps}
      className={cn(className)}
      data-placement={placement}
      data-slot="toast-viewport"
      ref={ref}
      style={style}
    >
      <div className="relative h-(--toaster-height) w-full shrink-0">
        {stack.placed.map(({ item, slot }) => (
          <ToastItemView
            align={align}
            closeLabel={messages.close}
            icons={icons}
            item={item}
            key={item.instance}
            onAnnounce={props.onAnnounce}
            onHeight={(height) => {
              stack.onHeight(item.instance, height);
            }}
            pendingLabel={messages.pending}
            side={side}
            slot={slot}
            store={store}
          />
        ))}
      </div>
    </div>
  );
}

// Timers run while the Toaster is mounted, and pause while the page is hidden.
function useConnectedStore(
  store: ToastStore,
  {
    duration,
    limit,
    visible,
  }: { duration: number; limit: number; visible: number },
) {
  useEffect(() => store.connect(), [store]);

  useEffect(() => {
    store.setLimit(limit);
  }, [limit, store]);

  useEffect(() => {
    store.setDuration(duration);
  }, [duration, store]);

  useEffect(() => {
    store.setVisible(visible);
  }, [store, visible]);

  useEffect(() => {
    const sync = () => {
      if (document.hidden) store.pause('hidden');
      else store.resume('hidden');
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      store.resume('hidden');
    };
  }, [store]);
}

// isClient is false on the server and through hydration, so the toasts and
// live regions mount only on the client.
function useStoreItems(store: ToastStore) {
  const isClient = useSyncExternalStore(subscribeNever, isTrue, isFalse);
  const items = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  return { isClient, items };
}
