import type { ReactNode } from 'react';
import type { QueuedToast } from 'react-aria-components';

export type ToastAction = {
  label: string;
  // Called when onPress throws or its promise rejects; reportError otherwise.
  onError?: (error: unknown) => void;
  // A returned promise keeps the action pending until it settles.
  onPress: () => unknown;
};

export type ToastBaseOptions = {
  closeOnAction?: boolean;
  description?: ReactNode;
  icon?: ReactNode;
  id?: string;
  onClose?: (reason: ToastCloseReason) => void;
  // High priority interrupts screen readers; destructive toasts always do.
  priority?: ToastPriority;
};

export type ToastCloseReason = 'evicted' | 'programmatic' | 'timeout' | 'user';

export type ToastContent = Readonly<{
  action: ToastAction | undefined;
  closeOnAction: boolean;
  custom: ((id: string) => ReactNode) | undefined;
  description: ReactNode;
  duration: number;
  icon: ReactNode;
  intent: ToastIntent;
  priority: ToastPriority;
  title: ReactNode;
}>;

export type ToastIntent =
  | 'destructive'
  | 'info'
  | 'loading'
  | 'neutral'
  | 'success'
  | 'warning';

// The store's bookkeeping beside what the caller passed.
export type ToastItem = Readonly<
  {
    // Identifies one toast's lifetime across every store: kept by an update in
    // place, new for each new toast, even over an exiting one with its id.
    instance: number;
    isExiting: boolean;
    // Changes whenever the content does, so the Toaster announces it again.
    version: number;
  } & QueuedToast<ToastContent>
>;

// A loading toast stays until it's updated or closed, so it takes no duration.
export type ToastLoadingOptions = { action?: ToastAction } & ToastBaseOptions;

// A toast with an action stays until it's closed, so it takes no duration.
export type ToastOptions = (
  | { action: ToastAction; duration?: never }
  | { action?: undefined; duration?: number }
) &
  ToastBaseOptions;

export type ToastPriority = 'high' | 'normal';

export type ToastPromiseMessage<T> =
  | ((value: T) => ReactNode | ToastPromiseState)
  | ReactNode
  | ToastPromiseState;

export type ToastPromiseState = { title: ReactNode } & ToastOptions;

export type ToastPromiseStates<T> = {
  error: ToastPromiseMessage<unknown>;
  loading: ({ title: ReactNode } & ToastLoadingOptions) | ReactNode;
  success: ToastPromiseMessage<T>;
};

export type ToastShowOptions = {
  custom?: ((id: string) => ReactNode) | undefined;
} & ToastOptions;

export type ToastTimer = { pause: () => void; resume: () => void };

export const defaultToastDuration = 5000;

export const defaultToastLimit = 10;

export const defaultToastVisible = 3;

export function callMessage<T>(message: ToastPromiseMessage<T>, value: T) {
  return typeof message === 'function' ? message(value) : message;
}

// Keeps its remaining time across a pause.
export function createTimer(callback: () => void, delay: number): ToastTimer {
  let id: ReturnType<typeof setTimeout> | undefined;
  let remaining = delay;
  let startedAt = 0;
  return {
    pause() {
      if (id === undefined) return;
      clearTimeout(id);
      id = undefined;
      remaining -= Date.now() - startedAt;
    },
    resume() {
      if (id !== undefined) return;
      startedAt = Date.now();
      id = setTimeout(
        () => {
          id = undefined;
          callback();
        },
        Math.max(remaining, 0),
      );
    },
  };
}

export function resolveContent(
  title: ReactNode,
  options: ToastShowOptions,
  intent: ToastIntent,
  fallbackDuration = defaultToastDuration,
): ToastContent {
  const { action, duration = fallbackDuration } = options;
  return {
    action,
    closeOnAction: options.closeOnAction ?? true,
    custom: options.custom,
    description: options.description,
    duration:
      action || intent === 'loading'
        ? Infinity
        : Math.max(Number.isNaN(duration) ? 0 : duration, defaultToastDuration),
    icon: options.icon,
    intent,
    priority:
      intent === 'destructive' ? 'high' : (options.priority ?? 'normal'),
    title,
  };
}

export function toPromiseState(message: ReactNode | ToastPromiseState) {
  if (!isPromiseState(message)) return { options: {}, title: message };
  const { title, ...options } = message;
  return { options, title };
}

// The stack and the store's timers read the same count: whole, at least 1,
// the default for NaN, and Infinity while focus shows every toast.
export function visibleCount(visible: number) {
  if (Number.isNaN(visible)) return defaultToastVisible;
  return Math.max(1, Math.floor(visible));
}

function isPromiseState(value: unknown): value is ToastPromiseState {
  return typeof value === 'object' && value !== null && 'title' in value;
}

// How long a message stays in its live region before it's cleared, so browse
// mode doesn't find a stale copy; long enough for a screen reader to read it.
export const announcementLifetime = 7000;

// A screen reader can miss text added to a live region in the same moment
// the region appears, as on a Toaster's first render, so each message waits.
export const announcementDelay = 100;

// The region pauses while hovered or focused, the stack while a tap holds it
// open, and the Toaster while the page is hidden.
export type ToastPauseSource = 'hidden' | 'region' | 'tap';

export type ToastSlot = {
  // Behind the front toast in a collapsed stack: clipped to its height.
  isBehind: boolean;
  // Past the visible count: kept, but out of sight and reach.
  isHidden: boolean;
  // From the stack's edge, negative upward.
  offset: number;
  scale: number;
  z: number;
};

// Runs the timers the store lists only while a Toaster is connected and nothing
// pauses them, so a toast sent before the Toaster mounts waits for it. The
// store lists the timers, newest first, so equal timers close in that order.
export class ToastClock {
  get hasHost() {
    return this.#hosts > 0;
  }

  get isRunning() {
    return this.#hosts > 0 && this.#pausedBy.size === 0;
  }

  #hosts = 0;
  #pausedBy = new Set<ToastPauseSource>();
  #timers: () => Iterable<ToastTimer>;

  constructor(timers: () => Iterable<ToastTimer>) {
    this.#timers = timers;
  }

  connect() {
    this.#hosts += 1;
    this.sync();
    let isConnected = true;
    return () => {
      if (!isConnected) return;
      isConnected = false;
      this.#hosts -= 1;
      // An unmounting region never resumes the toasts it paused.
      if (this.#hosts === 0) {
        this.#pausedBy.delete('region');
        this.#pausedBy.delete('tap');
      }
      this.sync();
    };
  }

  pause(source: ToastPauseSource) {
    this.#pausedBy.add(source);
    this.sync();
  }

  reset() {
    this.#pausedBy.clear();
  }

  resume(source: ToastPauseSource) {
    this.#pausedBy.delete(source);
    this.sync();
  }

  // For the store, after the shown toasts change.
  sync() {
    for (const timer of this.#timers()) {
      if (this.isRunning) timer.resume();
      else timer.pause();
    }
  }
}

// Adds the message as a new node, which screen readers announce even when the
// same text was announced moments before; replacing the text wouldn't be.
export function announce(region: HTMLElement | null, message: string) {
  const text = message.trim();
  if (!region || text === '') return;
  setTimeout(() => {
    const node = region.ownerDocument.createElement('div');
    node.textContent = text;
    region.append(node);
    setTimeout(() => {
      node.remove();
    }, announcementLifetime);
  }, announcementDelay);
}

// The title, then the description, as one sentence-separated message.
export function announcement(...parts: (null | string | undefined)[]) {
  return parts
    .map((part) => part?.trim() ?? '')
    .filter((part) => part !== '')
    .map((part) => (/[.!?…]$/u.test(part) ? part : `${part}.`))
    .join(' ');
}

export const toastGap = 8;
export const toastPeek = 12;
// Room above and below the stack: the toasts' bottom-4 or top-4 offset, and
// as much on the far side.
export const toasterInset = 32;
const shrink = 0.05;

export type StackOpenEvent =
  | 'blur'
  | 'escape'
  | 'focus'
  | 'focusToast'
  | 'hover'
  | 'tap'
  | 'tapOutside'
  | 'unhover';

// What a stack's region has seen: the pointer over it, focus inside it, a
// touch tap, and an Escape on the region itself, which F6 focuses.
type StackOpenState = Readonly<{
  hasFocus: boolean;
  isEscaped: boolean;
  isHovered: boolean;
  isTapped: boolean;
}>;

// Positions each toast: newest at the edge; collapsed, the next ones peek
// behind it, a little smaller; expanded, they follow one another. Past
// `visible` toasts, a toast waits hidden behind the stack. A closing toast
// keeps its place but takes no room: the ones behind it move up as it fades,
// and the stack stays tall enough to show it.
export function stackToasts({
  heights,
  isExpanded,
  items,
  side,
  visible,
}: {
  heights: ReadonlyMap<number, number>;
  isExpanded: boolean;
  items: readonly ToastItem[];
  side: 'bottom' | 'top';
  visible: number;
}) {
  const shown = visibleCount(visible);
  const sign = side === 'bottom' ? -1 : 1;
  const heightOf = (item: ToastItem) => heights.get(item.instance) ?? 0;
  const first = items.find((item) => !item.isExiting) ?? items[0];
  const front = first ? heightOf(first) : 0;
  const placed: { item: ToastItem; slot: ToastSlot }[] = [];
  let ahead = 0;
  let offset = 0;
  let reach = 0;
  for (const [index, item] of items.entries()) {
    // An open toast shows once fewer than `visible` open ones are ahead of
    // it; a closing toast keeps where it stood, so a hidden one exits hidden.
    const isHidden = (item.isExiting ? index : ahead) >= shown;
    const depth = Math.min(ahead, shown - 1);
    const isBehind = !isExpanded && ahead > 0;
    const start = isExpanded ? offset : depth * toastPeek;
    placed.push({
      item,
      slot: {
        isBehind,
        isHidden,
        offset: sign * start,
        scale: isExpanded ? 1 : 1 - depth * shrink,
        z: items.length - index,
      },
    });
    if (isHidden) continue;
    reach = Math.max(reach, start + (isBehind ? front : heightOf(item)));
    if (item.isExiting) continue;
    ahead += 1;
    offset += heightOf(item) + toastGap;
  }
  return { frontHeight: front, height: reach, placed };
}

export const closedStack: StackOpenState = {
  hasFocus: false,
  isEscaped: false,
  isHovered: false,
  isTapped: false,
};

// Escape closes the stack until the pointer leaves, focus leaves, or focus
// moves into a toast; a tap holds it open until a tap outside or Escape.
const changes: Readonly<Record<StackOpenEvent, Partial<StackOpenState>>> = {
  blur: { hasFocus: false, isEscaped: false },
  escape: { isEscaped: true, isTapped: false },
  focus: { hasFocus: true },
  focusToast: { isEscaped: false },
  hover: { isHovered: true },
  tap: { isTapped: true },
  tapOutside: { isTapped: false },
  unhover: { isEscaped: false, isHovered: false },
};

export function nextStackOpen(
  state: StackOpenState,
  event: StackOpenEvent,
): StackOpenState {
  return { ...state, ...changes[event] };
}

// Open on hover or focus unless escaped, or on a tap. A tap pauses the
// timers itself, since hover and focus pause them through React Aria. While
// focus is inside, nothing hides out from under it.
export function stackOpenView(state: StackOpenState) {
  const isPointed = (state.isHovered || state.hasFocus) && !state.isEscaped;
  return {
    isOpen: isPointed || state.isTapped,
    pausesTimers: state.isTapped,
    showsAll: state.hasFocus && !state.isEscaped,
  };
}
