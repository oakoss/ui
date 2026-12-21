import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  announce,
  announcement,
  announcementDelay,
  announcementLifetime,
  closedStack,
  nextStackOpen,
  resolveContent,
  type StackOpenEvent,
  stackOpenView,
  stackToasts,
  ToastClock,
  toastGap,
  type ToastItem,
} from './toast-core';

function region() {
  const nodes: { remove: () => void; textContent: string }[] = [];
  const element = {
    append(node: (typeof nodes)[number]) {
      nodes.push(node);
    },
    ownerDocument: {
      createElement: () => {
        const node = {
          remove: () => {
            nodes.splice(nodes.indexOf(node), 1);
          },
          textContent: '',
        };
        return node;
      },
    },
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- stands in for the DOM methods announce calls; this package's tests run in Node
  return { element: element as unknown as HTMLElement, nodes };
}

const texts = (nodes: { textContent: string }[]) =>
  nodes.map((node) => node.textContent);

function timer() {
  const calls: string[] = [];
  return {
    calls,
    pause: () => {
      calls.push('pause');
    },
    resume: () => {
      calls.push('resume');
    },
  };
}

const noTimers = () => [];

function item(instance: number, isExiting = false): ToastItem {
  return {
    content: resolveContent(`Toast ${String(instance)}`, {}, 'neutral'),
    instance,
    isExiting,
    key: `toast-${String(instance)}`,
    version: instance,
  };
}

// Newest first, as the store lists them.
const items = [item(3), item(2), item(1), item(0)];

const heights = new Map([
  [0, 30],
  [1, 50],
  [2, 40],
  [3, 60],
]);

function after(...events: StackOpenEvent[]) {
  let state = closedStack;
  for (const event of events) state = nextStackOpen(state, event);
  return stackOpenView(state);
}

function hidden(visible: number) {
  return layout({ visible }).placed.map(({ slot }) => slot.isHidden);
}

function layout(options: Partial<Parameters<typeof stackToasts>[0]> = {}) {
  return stackToasts({
    heights,
    isExpanded: false,
    items,
    side: 'bottom',
    visible: 3,
    ...options,
  });
}

describe('announce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('a message lands after the delay as its own node, then clears', () => {
    const { element, nodes } = region();
    announce(element, 'Saved.');
    announce(element, 'Saved.');
    expect(nodes).toHaveLength(0);
    vi.advanceTimersByTime(announcementDelay);
    expect(texts(nodes)).toEqual(['Saved.', 'Saved.']);
    vi.advanceTimersByTime(announcementLifetime);
    expect(nodes).toHaveLength(0);
  });

  test('a blank message or a missing region adds nothing', () => {
    const { element, nodes } = region();
    announce(element, ' '.repeat(3));
    announce(null, 'Saved.');
    vi.advanceTimersByTime(announcementDelay);
    expect(nodes).toHaveLength(0);
  });

  test('the parts join as sentences, keeping their own end punctuation', () => {
    expect(announcement('Changes saved', 'All files are up to date.')).toBe(
      'Changes saved. All files are up to date.',
    );
    expect(announcement('Done!', 'Saved…')).toBe('Done! Saved…');
    expect(announcement('Saved', null, '  ', undefined)).toBe('Saved.');
    expect(announcement()).toBe('');
  });
});

describe('ToastClock', () => {
  test('runs only with a host and no pause', () => {
    const clock = new ToastClock(noTimers);
    expect(clock.isRunning).toBe(false);
    const disconnect = clock.connect();
    expect(clock.isRunning).toBe(true);
    clock.pause('hidden');
    expect(clock.isRunning).toBe(false);
    clock.resume('hidden');
    expect(clock.isRunning).toBe(true);
    disconnect();
    expect(clock.isRunning).toBe(false);
  });

  test('a second disconnect from the same host does nothing', () => {
    const clock = new ToastClock(noTimers);
    const first = clock.connect();
    clock.connect();
    first();
    first();
    expect(clock.hasHost).toBe(true);
    expect(clock.isRunning).toBe(true);
  });

  test.each(['region', 'tap'] as const)(
    'the %s pause holds until the last host leaves',
    (source) => {
      const clock = new ToastClock(noTimers);
      const first = clock.connect();
      const second = clock.connect();
      clock.pause(source);
      first();
      expect(clock.isRunning).toBe(false);
      second();
      clock.connect();
      expect(clock.isRunning).toBe(true);
    },
  );

  test('the hidden pause outlives the hosts', () => {
    const clock = new ToastClock(noTimers);
    const disconnect = clock.connect();
    clock.pause('hidden');
    disconnect();
    clock.connect();
    expect(clock.isRunning).toBe(false);
  });

  test('reset clears every pause', () => {
    const clock = new ToastClock(noTimers);
    clock.connect();
    clock.pause('hidden');
    clock.pause('region');
    clock.reset();
    expect(clock.isRunning).toBe(true);
  });

  test('each change runs or stops the listed timers', () => {
    const listed = timer();
    const clock = new ToastClock(() => [listed]);
    const disconnect = clock.connect();
    expect(listed.calls.at(-1)).toBe('resume');
    clock.pause('region');
    expect(listed.calls.at(-1)).toBe('pause');
    clock.resume('region');
    expect(listed.calls.at(-1)).toBe('resume');
    disconnect();
    expect(listed.calls.at(-1)).toBe('pause');
  });

  test('a timer the store stops listing is left alone', () => {
    const listed = timer();
    let timers = [listed];
    const clock = new ToastClock(() => timers);
    clock.connect();
    timers = [];
    clock.pause('hidden');
    clock.resume('hidden');
    expect(listed.calls).toEqual(['resume']);
  });
});

describe('stackToasts', () => {
  test('collapsed, the next toasts peek behind the front one, smaller', () => {
    const { height, placed } = layout();
    expect(placed.map(({ slot }) => slot.offset)).toEqual([-0, -12, -24, -24]);
    expect(placed.map(({ slot }) => slot.scale)).toEqual([1, 0.95, 0.9, 0.9]);
    expect(placed.map(({ slot }) => slot.isBehind)).toEqual([
      false,
      true,
      true,
      true,
    ]);
    expect(height).toBe(60 + 2 * 12);
  });

  test('expanded, toasts follow one another by their heights', () => {
    const { height, placed } = layout({ isExpanded: true });
    expect(placed.map(({ slot }) => slot.offset)).toEqual([
      -0,
      -(60 + toastGap),
      -(60 + 40 + 2 * toastGap),
      -(60 + 40 + 50 + 3 * toastGap),
    ]);
    expect(placed.map(({ slot }) => slot.scale)).toEqual([1, 1, 1, 1]);
    expect(placed.map(({ slot }) => slot.isBehind)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(height).toBe(60 + 40 + 50 + 2 * toastGap);
  });

  test('past the visible count a toast is hidden and takes no room', () => {
    const { height, placed } = layout({ isExpanded: true, visible: 2 });
    expect(placed.map(({ slot }) => slot.isHidden)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(height).toBe(60 + 40 + toastGap);
  });

  test('hidden toasts stay hidden when every toast exits at once', () => {
    const exiting = items.map(({ instance }) => item(instance, true));
    const { placed } = layout({ items: exiting, visible: 2 });
    expect(placed.map(({ slot }) => slot.isHidden)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  test('at the top, toasts move down from the edge', () => {
    const { placed } = layout({ side: 'top' });
    expect(placed.map(({ slot }) => slot.offset)).toEqual([0, 12, 24, 24]);
  });

  test('newer toasts sit above older ones', () => {
    const { placed } = layout();
    expect(placed.map(({ slot }) => slot.z)).toEqual([4, 3, 2, 1]);
  });

  test('a visible count under 1 still shows the front toast', () => {
    const { placed } = layout({ visible: 0 });
    expect(placed[0]?.slot.isHidden).toBe(false);
  });

  test('a fractional count rounds down, and NaN takes the default', () => {
    expect(hidden(1.5)).toEqual([false, true, true, true]);
    expect(hidden(NaN)).toEqual([false, false, false, true]);
  });

  test('a hidden toast stays hidden while it exits', () => {
    const exiting = [item(3), item(2), item(1, true), item(0)];
    const { placed } = layout({ items: exiting, visible: 2 });
    expect(placed.map(({ slot }) => slot.isHidden)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  test('a closing toast keeps its place, and the ones behind it take its room', () => {
    const closing = [item(3), item(2, true), item(1), item(0)];
    const { height, placed } = layout({ isExpanded: true, items: closing });
    const offsets = placed.map(({ slot }) => slot.offset);
    expect(offsets.slice(0, 3)).toEqual([
      -0,
      -(60 + toastGap),
      -(60 + toastGap),
    ]);
    // The oldest moves into view as well, now that only two open toasts are
    // ahead of it.
    expect(offsets[3]).toBe(-(60 + toastGap + 50 + toastGap));
    expect(height).toBe(60 + toastGap + 50 + toastGap + 30);
  });

  test('collapsed, the toast behind a closing front one comes to the front', () => {
    const closing = [item(3, true), item(2), item(1), item(0)];
    const { frontHeight, height, placed } = layout({ items: closing });
    const slots = placed.map(({ slot }) => slot);
    expect(slots.map(({ isBehind }) => isBehind)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(slots[1]?.scale).toBe(1);
    expect(slots[2]?.offset).toBe(-12);
    expect(frontHeight).toBe(40);
    // Taller than the closing front toast now that the oldest peeks too.
    expect(height).toBe(40 + 2 * 12);
  });

  test('a waiting toast shows as soon as the one in front starts closing', () => {
    const closing = [item(3, true), item(2), item(1), item(0)];
    const one = layout({ items: closing, visible: 1 }).placed;
    expect(one.map(({ slot }) => slot.isHidden)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    const three = layout({ items: closing }).placed;
    expect(three.map(({ slot }) => slot.isHidden)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe('nextStackOpen', () => {
  test('closed until hovered, focused or tapped', () => {
    expect(after()).toEqual({
      isOpen: false,
      pausesTimers: false,
      showsAll: false,
    });
    expect(after('hover').isOpen).toBe(true);
    expect(after('focus').isOpen).toBe(true);
    expect(after('tap').isOpen).toBe(true);
  });

  test('only a tap pauses the timers itself', () => {
    expect(after('hover').pausesTimers).toBe(false);
    expect(after('focus').pausesTimers).toBe(false);
    expect(after('tap').pausesTimers).toBe(true);
    expect(after('tap', 'tapOutside').pausesTimers).toBe(false);
  });

  test('Escape closes it, and a tap with it', () => {
    expect(after('hover', 'escape').isOpen).toBe(false);
    expect(after('focus', 'escape').isOpen).toBe(false);
    expect(after('tap', 'escape')).toEqual({
      isOpen: false,
      pausesTimers: false,
      showsAll: false,
    });
  });

  test('leaving, blurring or focusing a toast lets it open again', () => {
    expect(after('hover', 'escape', 'unhover', 'hover').isOpen).toBe(true);
    expect(after('focus', 'escape', 'blur', 'focus').isOpen).toBe(true);
    expect(after('focus', 'escape', 'focusToast').isOpen).toBe(true);
  });

  test('everything shows while focus is inside, until Escape', () => {
    expect(after('focus').showsAll).toBe(true);
    expect(after('hover').showsAll).toBe(false);
    expect(after('focus', 'escape').showsAll).toBe(false);
    expect(after('focus', 'blur').showsAll).toBe(false);
  });
});
