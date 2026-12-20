import type { ReactNode } from 'react';
import type { ToastState } from 'react-aria-components';

import {
  callMessage,
  createTimer,
  defaultToastDuration,
  defaultToastLimit,
  defaultToastVisible,
  resolveContent,
  type ToastBaseOptions,
  ToastClock,
  type ToastCloseReason,
  type ToastContent,
  type ToastIntent,
  type ToastItem,
  type ToastLoadingOptions,
  type ToastOptions,
  type ToastPauseSource,
  type ToastPromiseState,
  type ToastPromiseStates,
  type ToastShowOptions,
  type ToastTimer,
  toPromiseState,
  visibleCount,
} from './toast-core';

type Entry = {
  readonly content: ToastContent;
  readonly instance: number;
  isExiting: boolean;
  readonly key: string;
  readonly onClose: ((reason: ToastCloseReason) => void) | undefined;
  readonly timer: ToastTimer | undefined;
  readonly version: number;
};

type ShowToast = (title: ReactNode, options?: ToastOptions) => string;

// What trackPromise needs from the store; an entry is one shown toast.
type ToastPromiseHost = {
  dismiss: (key: string) => void;
  // Whether this entry is still the open toast under its id.
  isOpen: (entry: Entry) => boolean;
  show: (
    title: ReactNode,
    options: ToastShowOptions,
    intent: ToastIntent,
  ) => Entry;
};

// Toasts newest first. The ToastClock runs the timers of the toasts the
// stack shows; one waiting behind it keeps its time until it moves up.
export class ToastStore implements ToastState<ToastContent> {
  static #version = 0;
  get visibleToasts() {
    return this.#visible;
  }
  #clock = new ToastClock(() => this.#shownTimers());
  #duration = defaultToastDuration;
  #entries: Entry[] = [];
  #limit = defaultToastLimit;
  #listeners = new Set<() => void>();
  #nextId = 0;
  #serverSnapshot: ToastItem[] = [];
  #shown = defaultToastVisible;

  #visible: ToastItem[] = [];

  // After an action's work: closes its toast, at that version, when the
  // toast closes on action.
  actionDone({ key, version }: ToastItem) {
    const entry = this.#open(key);
    if (entry?.version !== version || !entry.content.closeOnAction) return;
    this.#close(entry, 'user');
  }

  add(content: ToastContent) {
    const { action, duration, intent, title, ...rest } = content;
    const timing = action ? { action } : { duration };
    return this.show(title, { ...rest, ...timing }, intent);
  }

  // ToastState's close: the user closed it. A version closes only that
  // version, so a late action leaves its replacement open.
  close(key: string, version?: number) {
    const entry = this.#open(key);
    if (!entry || (version !== undefined && entry.version !== version)) return;
    this.#close(entry, 'user');
  }

  // Called by a mounted Toaster; the returned function disconnects it.
  connect() {
    const disconnect = this.#clock.connect();
    return () => {
      disconnect();
      if (this.#clock.hasHost) {
        return;
      }

      this.#sweep();
      this.#emit();
    };
  }

  dismiss(key?: string) {
    for (const entry of this.#entries) {
      if (key === undefined || entry.key === key) {
        this.#close(entry, 'programmatic');
      }
    }
  }

  getServerSnapshot = () => this.#serverSnapshot;

  getSnapshot = () => this.#visible;

  pause(source: ToastPauseSource) {
    this.#clock.pause(source);
  }

  pauseAll() {
    this.pause('region');
  }

  promise<T>(
    input: (() => Promise<T>) | Promise<T>,
    states: ToastPromiseStates<T>,
    options: ToastBaseOptions = {},
  ) {
    const host: ToastPromiseHost = {
      dismiss: (key) => {
        this.dismiss(key);
      },
      isOpen: (entry) => this.#open(entry.key) === entry,
      show: (title, showOptions, intent) =>
        this.#show(title, showOptions, intent),
    };
    return trackPromise(host, input, states, options);
  }

  // Takes a closed toast out once its exit has finished.
  remove(key: string) {
    const next = this.#entries.filter(
      (entry) => entry.key !== key || !entry.isExiting,
    );
    if (next.length === this.#entries.length) return;
    this.#entries = next;
    this.#emit();
  }

  // Drops every toast without close callbacks and restores defaults, for tests.
  reset() {
    for (const entry of this.#entries) entry.timer?.pause();
    this.#duration = defaultToastDuration;
    this.#entries = [];
    this.#limit = defaultToastLimit;
    this.#shown = defaultToastVisible;
    this.#clock.reset();
    this.#emit();
  }

  resume(source: ToastPauseSource) {
    this.#clock.resume(source);
  }

  resumeAll() {
    this.resume('region');
  }

  // The duration of toasts shown from now on that don't set their own;
  // resolveContent floors it.
  setDuration(duration: number) {
    this.#duration = duration;
  }

  setLimit(limit: number) {
    if (Number.isNaN(limit)) return;
    this.#limit = Math.max(1, limit);
    this.#evict();
  }

  // How many toasts the stack shows, which are the ones whose timers run.
  setVisible(visible: number) {
    this.#shown = visibleCount(visible);
    this.#syncTimers();
  }

  show(
    title: ReactNode,
    options: ToastShowOptions = {},
    intent: ToastIntent = 'neutral',
  ) {
    return this.#show(title, options, intent).key;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  #close(entry: Entry, reason: ToastCloseReason) {
    // An onClose that replaced this toast mid-loop has already taken it out.
    if (entry.isExiting || !this.#entries.includes(entry)) return;
    entry.timer?.pause();
    entry.isExiting = true;
    this.#syncTimers();
    this.#sweep();
    this.#emit();
    try {
      entry.onClose?.(reason);
    } catch (error: unknown) {
      // Report it without leaving the store's work half done.
      queueMicrotask(() => {
        throw error;
      });
    }
  }

  #createId() {
    let key: string;
    do key = `toast-${String((this.#nextId += 1))}`;
    while (this.#entries.some((entry) => entry.key === key));
    return key;
  }

  #emit() {
    this.#visible = this.#entries.map((entry) => ({
      content: entry.content,
      instance: entry.instance,
      isExiting: entry.isExiting,
      key: entry.key,
      version: entry.version,
    }));
    for (const listener of this.#listeners) listener();
  }

  #evict() {
    for (const entry of this.#openEntries().slice(this.#limit))
      this.#close(entry, 'evicted');
  }

  #open(key: string) {
    return this.#entries.find((entry) => entry.key === key && !entry.isExiting);
  }

  #openEntries() {
    return this.#entries.filter((entry) => !entry.isExiting);
  }

  #show(title: ReactNode, options: ToastShowOptions, intent: ToastIntent) {
    const key = options.id ?? this.#createId();
    // The same id replaces an open toast in place, with the new call's
    // options. A closing one is dropped at once, and the new toast is new.
    const existing = this.#open(key);
    existing?.timer?.pause();
    const content = resolveContent(title, options, intent, this.#duration);
    const version = (ToastStore.#version += 1);
    const entry: Entry = {
      content,
      instance: existing?.instance ?? version,
      isExiting: false,
      key,
      onClose: options.onClose,
      timer: Number.isFinite(content.duration)
        ? createTimer(() => {
            this.#close(entry, 'timeout');
          }, content.duration)
        : undefined,
      version,
    };
    this.#entries = existing
      ? this.#entries.map((other) => (other === existing ? entry : other))
      : [entry, ...this.#entries.filter((other) => other.key !== key)];
    this.#evict();
    this.#syncTimers();
    this.#emit();
    return entry;
  }

  *#shownTimers() {
    for (const entry of this.#openEntries().slice(0, this.#shown)) {
      if (entry.timer) yield entry.timer;
    }
  }

  // Closing toasts wait for a Toaster to play their exit; with none, they go.
  #sweep() {
    if (this.#clock.hasHost) return;
    this.#entries = this.#entries.filter((entry) => !entry.isExiting);
  }

  // Toasts past the shown ones hold their time; the clock runs the rest.
  #syncTimers() {
    for (const entry of this.#openEntries().slice(this.#shown)) {
      entry.timer?.pause();
    }
    this.#clock.sync();
  }
}

// Shows a loading toast and updates it in place when the promise settles.
function trackPromise<T>(
  host: ToastPromiseHost,
  input: (() => Promise<T>) | Promise<T>,
  states: ToastPromiseStates<T>,
  options: ToastBaseOptions,
) {
  const promise = typeof input === 'function' ? input() : input;
  const loading = toPromiseState(states.loading);
  // Captured before an onClose run by this show can reuse the id.
  const own = host.show(
    loading.title,
    { ...options, ...loading.options },
    'loading',
  );
  const { key } = own;
  const settle = (message: ReactNode | ToastPromiseState, isOk: boolean) => {
    const { options: stateOptions, title } = toPromiseState(message);
    host.show(
      title,
      { ...options, ...stateOptions, id: key },
      isOk ? 'success' : 'destructive',
    );
  };
  const watch = async () => {
    const [result] = await Promise.allSettled([promise]);
    // A toast closed or replaced meanwhile stays that way.
    if (!host.isOpen(own)) return;
    try {
      if (result.status === 'fulfilled') {
        settle(callMessage(states.success, result.value), true);
      } else {
        settle(callMessage(states.error, result.reason), false);
      }
    } catch (error: unknown) {
      // A message that throws mustn't leave the spinner up.
      host.dismiss(key);
      throw error;
    }
  };
  void watch();
  return promise;
}

export const toastStore = new ToastStore();

// A server render has no Toaster to show a toast, so calls there do nothing.
const isServer = () => typeof document === 'undefined';

function showAs(intent: ToastIntent): ShowToast {
  return (title, options) =>
    isServer() ? (options?.id ?? '') : toastStore.show(title, options, intent);
}

export const toast = Object.assign(showAs('neutral'), {
  // The title names the toast for screen readers; render draws all of it.
  custom: (
    render: (id: string) => ReactNode,
    options: { title: string } & ToastOptions,
  ) => {
    const { title, ...rest } = options;
    return isServer()
      ? (options.id ?? '')
      : toastStore.show(title, { ...rest, custom: render });
  },
  destructive: showAs('destructive'),
  dismiss: (id?: string) => {
    toastStore.dismiss(id);
  },
  dismissAll: () => {
    toastStore.dismiss();
  },
  info: showAs('info'),
  loading: (title: ReactNode, options?: ToastLoadingOptions) =>
    isServer()
      ? (options?.id ?? '')
      : toastStore.show(title, options, 'loading'),
  promise: <T>(
    input: (() => Promise<T>) | Promise<T>,
    states: ToastPromiseStates<T>,
    options?: ToastBaseOptions,
  ) =>
    isServer()
      ? typeof input === 'function'
        ? input()
        : input
      : toastStore.promise(input, states, options),
  reset: () => {
    toastStore.reset();
  },
  success: showAs('success'),
  warning: showAs('warning'),
});
