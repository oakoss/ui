import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  defaultToastDuration,
  defaultToastLimit,
  type ToastCloseReason,
} from './toast-core';
import { ToastStore } from './toast-store';

function connected() {
  const store = new ToastStore();
  store.connect();
  return store;
}

const titles = (store: ToastStore) =>
  store.visibleToasts.map((item) => item.content.title);

function newest(store: ToastStore) {
  const [first] = store.visibleToasts;
  if (!first) throw new Error('No toast');
  return first;
}

const isOpen = (store: ToastStore, key: string) =>
  store.visibleToasts.some((item) => item.key === key && !item.isExiting);

const open = (store: ToastStore) =>
  store.visibleToasts
    .filter((item) => !item.isExiting)
    .map((item) => item.content.title);

const loadingStates = { error: 'Failed', loading: 'Saving', success: 'Saved' };

// Lets the store's promise handling run after the caller's await.
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('show and close', () => {
  test('a toast closes after the default duration, with reason timeout', () => {
    const store = connected();
    const onClose = vi.fn<(reason: ToastCloseReason) => void>();
    const key = store.show('Saved', { onClose });
    vi.advanceTimersByTime(defaultToastDuration - 1);
    expect(isOpen(store, key)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen(store, key)).toBe(false);
    expect(onClose).toHaveBeenCalledExactlyOnceWith('timeout');
  });

  test('a shorter duration is raised to the minimum', () => {
    const store = connected();
    const key = store.show('Saved', { duration: 1000 });
    vi.advanceTimersByTime(1000);
    expect(isOpen(store, key)).toBe(true);
    vi.advanceTimersByTime(defaultToastDuration - 1000);
    expect(isOpen(store, key)).toBe(false);
  });

  test('a longer duration is kept', () => {
    const store = connected();
    const key = store.show('Saved', { duration: 8000 });
    vi.advanceTimersByTime(7999);
    expect(isOpen(store, key)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen(store, key)).toBe(false);
  });

  test('a toast with an action, or loading, never times out', () => {
    const store = connected();
    const withAction = store.show('Deleted', {
      action: { label: 'Undo', onPress: vi.fn() },
    });
    const loading = store.show('Saving', {}, 'loading');
    const forever = store.show('Pinned', { duration: Infinity });
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, withAction)).toBe(true);
    expect(isOpen(store, loading)).toBe(true);
    expect(isOpen(store, forever)).toBe(true);
  });

  test('a toast with an action takes no duration', () => {
    const store = new ToastStore();
    const action = { label: 'Undo', onPress: vi.fn() };
    // @ts-expect-error -- an action keeps the toast until it's closed
    store.show('Deleted', { action, duration: 8000 });
    expect(newest(store).content.duration).toBe(Infinity);
  });

  test('pausing keeps the remaining time', () => {
    const store = connected();
    const key = store.show('Saved');
    vi.advanceTimersByTime(3000);
    store.pauseAll();
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, key)).toBe(true);
    store.resumeAll();
    vi.advanceTimersByTime(defaultToastDuration - 3000 - 1);
    expect(isOpen(store, key)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen(store, key)).toBe(false);
  });

  test('timers wait until every pause source resumes', () => {
    const store = connected();
    const key = store.show('Saved');
    store.pause('hidden');
    store.pauseAll();
    store.resumeAll();
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, key)).toBe(true);
    store.resume('hidden');
    vi.advanceTimersByTime(defaultToastDuration);
    expect(isOpen(store, key)).toBe(false);
  });

  test('a toast sent before a Toaster connects waits for it', () => {
    const store = new ToastStore();
    const key = store.show('Saved');
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, key)).toBe(true);
    store.connect();
    vi.advanceTimersByTime(defaultToastDuration);
    expect(isOpen(store, key)).toBe(false);
  });

  test('the same id replaces the toast in place and restarts its timer', () => {
    const store = connected();
    store.show('First');
    const key = store.show('Saving', { id: 'save' });
    const { version } = newest(store);
    vi.advanceTimersByTime(4000);
    store.show('Saved', { description: 'All changes', id: 'save' }, 'success');
    expect(titles(store)).toEqual(['Saved', 'First']);
    const updated = newest(store);
    expect(updated.content).toMatchObject({
      description: 'All changes',
      intent: 'success',
    });
    expect(updated.version).toBeGreaterThan(version);
    vi.advanceTimersByTime(defaultToastDuration - 1);
    expect(isOpen(store, key)).toBe(true);
  });

  test('past the limit the oldest is evicted', () => {
    const store = connected();
    const onClose = vi.fn<(reason: ToastCloseReason) => void>();
    const oldest = store.show('One', { onClose });
    for (let index = 0; index < defaultToastLimit; index += 1)
      store.show('More');
    expect(isOpen(store, oldest)).toBe(false);
    expect(onClose).toHaveBeenCalledExactlyOnceWith('evicted');
    store.setLimit(1);
    expect(store.visibleToasts.filter((item) => !item.isExiting)).toHaveLength(
      1,
    );
  });

  test('close reasons: the close button, dismiss and dismiss all', () => {
    const store = connected();
    const reasons: ToastCloseReason[] = [];
    const onClose = (reason: ToastCloseReason) => {
      reasons.push(reason);
    };
    const first = store.show('One', { onClose });
    store.show('Two', { onClose });
    store.show('Three', { onClose });
    store.close(first);
    store.close(first);
    store.dismiss();
    expect(reasons).toEqual(['user', 'programmatic', 'programmatic']);
  });

  test('a closed toast stays for its exit until removed', () => {
    const store = connected();
    const key = store.show('Saved');
    store.dismiss(key);
    expect(store.visibleToasts).toHaveLength(1);
    expect(newest(store).isExiting).toBe(true);
    store.remove(key);
    expect(store.visibleToasts).toHaveLength(0);
  });

  test('with no Toaster connected a closed toast goes at once', () => {
    const store = new ToastStore();
    const key = store.show('Saved');
    store.dismiss(key);
    expect(store.visibleToasts).toHaveLength(0);
  });

  test('a closed toast that never finished its exit goes when the Toaster leaves', () => {
    const store = new ToastStore();
    const disconnect = store.connect();
    store.dismiss(store.show('Saved'));
    disconnect();
    expect(store.visibleToasts).toHaveLength(0);
  });

  test('the snapshot changes only when the toasts do', () => {
    const store = connected();
    const listener = vi.fn<() => void>();
    store.subscribe(listener);
    store.show('Saved');
    const snapshot = store.getSnapshot();
    store.pauseAll();
    store.resumeAll();
    expect(store.getSnapshot()).toBe(snapshot);
    expect(listener).toHaveBeenCalledOnce();
  });

  test('a destructive toast is always high priority', () => {
    const store = connected();
    store.show('Failed', {}, 'destructive');
    store.show('Failed quietly', { priority: 'normal' }, 'destructive');
    store.show('Saved', {}, 'success');
    store.show('Urgent', { priority: 'high' }, 'info');
    expect(store.visibleToasts.map((item) => item.content.priority)).toEqual([
      'high',
      'normal',
      'high',
      'high',
    ]);
  });

  test('a toast closes on its action unless told otherwise', () => {
    const store = connected();
    const action = { label: 'Undo', onPress: vi.fn() };
    store.show('Kept', { action, closeOnAction: false });
    store.show('Closes', { action });
    expect(
      store.visibleToasts.map((item) => item.content.closeOnAction),
    ).toEqual([true, false]);
  });

  test('add() keeps the content it is given', () => {
    const store = connected();
    const action = { label: 'Undo', onPress: vi.fn() };
    store.show('Template', { action, closeOnAction: false }, 'warning');
    store.add(newest(store).content);
    expect(newest(store).content).toMatchObject({
      action,
      closeOnAction: false,
      duration: Infinity,
      intent: 'warning',
      title: 'Template',
    });
  });

  test('a timer runs once even when other toasts resync it', () => {
    const store = connected();
    const first = store.show('First');
    vi.advanceTimersByTime(3000);
    store.show('Second');
    store.pauseAll();
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, first)).toBe(true);
    store.resumeAll();
    vi.advanceTimersByTime(defaultToastDuration - 3000 - 1);
    expect(isOpen(store, first)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen(store, first)).toBe(false);
  });

  test('timers stop when the last Toaster disconnects', () => {
    const store = new ToastStore();
    const disconnect = store.connect();
    const key = store.show('Saved');
    vi.advanceTimersByTime(1000);
    disconnect();
    vi.advanceTimersByTime(60_000);
    expect(isOpen(store, key)).toBe(true);
  });

  test('a region paused when its Toaster unmounted no longer pauses', () => {
    const store = new ToastStore();
    const disconnect = store.connect();
    store.pauseAll();
    disconnect();
    store.connect();
    const key = store.show('Saved');
    vi.advanceTimersByTime(defaultToastDuration);
    expect(isOpen(store, key)).toBe(false);
  });

  test('a NaN duration falls back to the default', () => {
    const store = connected();
    const key = store.show('Saved', { duration: NaN });
    vi.advanceTimersByTime(defaultToastDuration);
    expect(isOpen(store, key)).toBe(false);
  });
});

describe('timers', () => {
  test('a closed or replaced toast leaves no timer running', () => {
    const store = connected();
    const key = store.show('Saving', { id: 'a' });
    store.show('Saved', { id: 'a' });
    expect(vi.getTimerCount()).toBe(1);
    store.close(key);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('a toast an eviction callback closes or replaces leaves no stray timer', () => {
    const store = connected();
    store.setLimit(1);
    store.show('Old', {
      onClose: () => {
        store.dismiss();
      },
    });
    store.show('New');
    expect(open(store)).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
    store.show('Older', {
      onClose: () => {
        store.show('Replacement', { id: 'n' });
      },
    });
    store.show('Newer', { id: 'n' });
    expect(open(store)).toEqual(['Replacement']);
    expect(vi.getTimerCount()).toBe(1);
  });

  test('toasts with the same time left close newest first', () => {
    const store = new ToastStore();
    const closed: string[] = [];
    for (const title of ['A', 'B']) {
      store.show(title, {
        onClose: () => {
          closed.push(title);
        },
      });
    }
    store.connect();
    vi.advanceTimersByTime(defaultToastDuration);
    expect(closed).toEqual(['B', 'A']);
  });

  test('a toast past the visible count holds its time until it moves up', () => {
    const store = connected();
    for (const title of ['Oldest', 'B', 'C']) {
      store.show(title, { duration: 5000 });
    }
    const newest = store.show('Newest', { duration: 5000 });
    vi.advanceTimersByTime(4000);
    store.close(newest);
    vi.advanceTimersByTime(1000);
    expect(open(store)).toEqual(['Oldest']);
    vi.advanceTimersByTime(3999);
    expect(open(store)).toEqual(['Oldest']);
    vi.advanceTimersByTime(1);
    expect(open(store)).toEqual([]);
  });

  test('setVisible runs the timers it reaches and holds the rest', () => {
    const store = connected();
    store.setVisible(1);
    store.show('Older', { duration: 5000 });
    store.show('Newer', { duration: Infinity });
    vi.advanceTimersByTime(6000);
    expect(open(store)).toEqual(['Newer', 'Older']);
    store.setVisible(2);
    vi.advanceTimersByTime(5000);
    expect(open(store)).toEqual(['Newer']);
  });

  test('setVisible keeps at least one', () => {
    const store = connected();
    store.setVisible(0);
    store.show('Older', { duration: 5000 });
    store.show('Newer', { duration: 5000 });
    vi.advanceTimersByTime(5000);
    expect(open(store)).toEqual(['Older']);
  });

  test('a fractional count runs the timers of the toasts the stack shows', () => {
    const store = connected();
    store.setVisible(2.5);
    for (const title of ['Oldest', 'Middle', 'Newest']) {
      store.show(title, { duration: 5000 });
    }
    vi.advanceTimersByTime(5000);
    expect(open(store)).toEqual(['Oldest']);
  });
});

describe('promise', () => {
  test('a promise shows loading, then success with the value', async () => {
    const store = connected();
    const result = store.promise(Promise.resolve(3), {
      error: 'Failed',
      loading: 'Saving',
      success: (count) => ({
        description: 'Synced',
        title: `${String(count)} saved`,
      }),
    });
    expect(store.visibleToasts[0]?.content).toMatchObject({
      duration: Infinity,
      intent: 'loading',
    });
    await expect(result).resolves.toBe(3);
    await settle();
    expect(store.visibleToasts[0]?.content).toMatchObject({
      description: 'Synced',
      intent: 'success',
      title: '3 saved',
    });
  });

  test('a rejected promise shows the error and is returned to the caller', async () => {
    const store = connected();
    const failure = new Error('offline');
    const result = store.promise(() => Promise.reject(failure), {
      ...loadingStates,
      error: (error) => `Failed: ${String(error)}`,
    });
    await expect(result).rejects.toBe(failure);
    await settle();
    expect(store.visibleToasts[0]?.content).toMatchObject({
      intent: 'destructive',
      title: 'Failed: Error: offline',
    });
  });

  test('shared promise options reach each state, and a state’s own win', async () => {
    const store = connected();
    const onClose = vi.fn<(reason: ToastCloseReason) => void>();
    const key = store.promise(
      Promise.resolve(),
      {
        ...loadingStates,
        success: { description: 'From the state', title: 'Saved' },
      },
      { description: 'Shared', icon: 'icon', id: 'p', onClose },
    );
    expect(store.visibleToasts[0]).toMatchObject({
      content: { description: 'Shared', icon: 'icon' },
      key: 'p',
    });
    await key;
    await settle();
    expect(store.visibleToasts[0]?.content).toMatchObject({
      description: 'From the state',
      icon: 'icon',
    });
    store.dismiss();
    expect(onClose).toHaveBeenCalledExactlyOnceWith('programmatic');
  });

  test('a loading toast closed before its promise settles stays closed', async () => {
    const store = connected();
    const onClose = vi.fn<(reason: ToastCloseReason) => void>();
    const result = store.promise(Promise.resolve(), loadingStates, {
      id: 'p',
      onClose,
    });
    store.close('p');
    await result;
    await settle();
    expect(open(store)).toEqual([]);
    expect(onClose).toHaveBeenCalledExactlyOnceWith('user');
  });

  test('a promise settles only its own toast when another reuses its id', async () => {
    const store = connected();
    const first = Promise.withResolvers<string>();
    const second = Promise.withResolvers<string>();
    const firstOnClose = vi.fn<(reason: ToastCloseReason) => void>();
    const messages = {
      error: (error: unknown) => `Failed: ${String(error)}`,
      loading: 'Saving',
      success: (value: string) => value,
    };
    void store.promise(first.promise, messages, {
      id: 'save',
      onClose: firstOnClose,
    });
    const result = store.promise(second.promise, messages, { id: 'save' });
    first.resolve('First saved');
    await settle();
    expect(open(store)).toEqual(['Saving']);
    second.reject(new Error('offline'));
    await expect(result).rejects.toThrow('offline');
    await settle();
    expect(open(store)).toEqual(['Failed: Error: offline']);
    expect(firstOnClose).not.toHaveBeenCalled();
  });

  test('a promise settles nothing when an eviction reused its id at once', async () => {
    const store = connected();
    store.setLimit(1);
    store.show('Old', {
      onClose: () => {
        store.dismiss('a');
        store.show('Mine', { id: 'a' });
      },
    });
    const result = store.promise(Promise.resolve(), loadingStates, { id: 'a' });
    await result;
    await settle();
    expect(open(store)).toEqual(['Mine']);
  });

  test('a promise pending across reset shows nothing when it settles', async () => {
    const store = connected();
    const result = store.promise(Promise.resolve(), loadingStates);
    store.reset();
    await result;
    await settle();
    expect(store.visibleToasts).toHaveLength(0);
  });

  test('a message that throws closes the loading toast and is reported', async () => {
    const store = connected();
    const failure = new Error('message failed');
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on('unhandledRejection', onRejection);
    const result = store.promise(Promise.resolve(), {
      ...loadingStates,
      success: () => {
        throw failure;
      },
    });
    await result;
    await settle();
    await vi.waitFor(() => {
      expect(rejections).toEqual([failure]);
    });
    process.off('unhandledRejection', onRejection);
    expect(open(store)).toEqual([]);
  });

  test('a loading toast never times out', () => {
    const store = connected();
    void store.promise(
      Promise.withResolvers<undefined>().promise,
      loadingStates,
    );
    vi.advanceTimersByTime(defaultToastDuration * 10);
    expect(open(store)).toEqual(['Saving']);
  });
});
