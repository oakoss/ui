import {
  toasterInset,
  toastPeek,
} from '@oakoss/ui/components/ui/feedback/toast/toast';
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test';

import { part } from '#/helpers/parts';
import { parkPointer } from '#/helpers/pointer';
import { atViewportSize, atViewportWidth } from '#/helpers/viewport';
import { finished, hoverFresh } from '#/overlays/overlay-test';

import preview from '../../.storybook/preview';
import { Demo, demoStore, resetDemoStore } from './toast-demo';

const forever = { duration: Infinity } as const;

const tall = 'A second line makes it taller than the others.';

function description(isTall: boolean) {
  return isTall ? { description: tall } : {};
}

function innerOpacity(toast: HTMLElement | undefined) {
  return toast ? getComputedStyle(part('toast-inner', toast)).opacity : '';
}

async function isCollapsed(toasts: HTMLElement[]) {
  await waitFor(async () => {
    await expect(part('toast-viewport')).not.toHaveAttribute('data-expanded');
  });
  await Promise.all(toasts.map((toast) => finished(toast)));
  const [front, ...behind] = toasts;
  const bottoms = toasts.map((toast) => toast.getBoundingClientRect().bottom);
  // Each older toast peeks out above the one in front of it.
  await expect(
    bottoms.slice(1).every((bottom, index) => bottom < (bottoms[index] ?? 0)),
  ).toBe(true);
  // The ones behind take the front toast's height, their content hidden.
  await expect(behind.map((toast) => toast.offsetHeight)).toEqual(
    behind.map(() => front?.offsetHeight),
  );
  await expect(behind.map((toast) => innerOpacity(toast))).toEqual(
    behind.map(() => '0'),
  );
  await expect(innerOpacity(front)).toBe('1');
  // Collapsed, the region holds the front toast and the peeks.
  await expect(part('toast-viewport').offsetHeight).toBe(
    (front?.offsetHeight ?? 0) + behind.length * toastPeek + toasterInset,
  );
}

async function isExpanded(toasts: HTMLElement[]) {
  await waitFor(async () => {
    await expect(part('toast-viewport')).toHaveAttribute('data-expanded');
  });
  await Promise.all(toasts.map((toast) => finished(toast)));
  // One after another, without overlapping, all inside the region.
  const boxes = toasts.map((toast) => toast.getBoundingClientRect());
  await expect(
    boxes
      .slice(1)
      .every((older, index) => older.bottom <= (boxes[index]?.top ?? 0)),
  ).toBe(true);
  await expect(toasts.map((toast) => innerOpacity(toast))).toEqual(
    toasts.map(() => '1'),
  );
  await expect(
    part('toast-viewport').getBoundingClientRect().top,
  ).toBeLessThanOrEqual(boxes.at(-1)?.top ?? 0);
}

// Shows three toasts, newest first in the result, with one taller than the
// rest: the newest by default, or the oldest so the toasts behind the front
// one have to be clipped to its height.
async function showThree(tallest: 'newest' | 'oldest' = 'newest') {
  demoStore.show('Oldest', {
    ...forever,
    ...description(tallest === 'oldest'),
  });
  demoStore.show('Middle', forever);
  demoStore.show('Newest', {
    ...forever,
    ...description(tallest === 'newest'),
  });
  const toasts = await waitFor(() =>
    ['Newest', 'Middle', 'Oldest'].map((name) => toastTitled(name)),
  );
  await Promise.all(toasts.map((toast) => finished(toast)));
  return toasts;
}

// Past the visible count a toast has no accessible name, so the stories find
// each by its title.
function toastTitled(name: string) {
  const title = [...document.querySelectorAll('[data-slot=toast-title]')].find(
    (element) => element.textContent === name,
  );
  const toast = title?.closest('[data-slot=toast]');
  if (!(toast instanceof HTMLElement)) throw new TypeError(`No toast ${name}`);
  return toast;
}

const meta = preview.meta({
  beforeEach: resetDemoStore,
  component: Demo,
  title: 'Feedback/Toast/Stack',
});

// Newest in front at the edge; the next two peek behind it, their content
// hidden, until the stack opens.
export const Collapsed = meta.story({
  play: async () => {
    const toasts = await showThree();
    await isCollapsed(toasts);
    await expect(toasts[0]).not.toHaveAttribute('data-behind');
    await expect(toasts[1]).toHaveAttribute('data-behind');
    await expect(toasts[2]).toHaveAttribute('data-behind');
  },
});

// A tap opens it on touch screens and pauses the timers; a tap outside
// closes it. Kept above a hover story, which fails on its first attempt if
// hoverFresh stops outlasting React Aria's ignore-mouse-after-touch window.
export const TapExpands = meta.story({
  play: async () => {
    const pause = spyOn(demoStore, 'pause');
    const resume = spyOn(demoStore, 'resume');
    const toasts = await showThree();
    await userEvent.pointer({ keys: '[TouchA]', target: toasts[0] });
    await isExpanded(toasts);
    await expect(pause).toHaveBeenCalledWith('tap');
    await expect(resume).not.toHaveBeenCalled();
    await userEvent.pointer({ keys: '[TouchA]', target: document.body });
    await isCollapsed(toasts);
    await expect(resume).toHaveBeenCalledWith('tap');
  },
});

// A taller toast behind the front one is clipped to the front toast's height
// until the stack opens.
export const TallerBehind = meta.story({
  play: async () => {
    const toasts = await showThree('oldest');
    await isCollapsed(toasts);
    await hoverFresh(part('toast-viewport'));
    await isExpanded(toasts);
  },
});

// Hovering opens the stack, and leaving closes it.
export const HoverExpands = meta.story({
  play: async () => {
    const toasts = await showThree();
    await hoverFresh(part('toast-viewport'));
    await isExpanded(toasts);
    await userEvent.unhover(part('toast-viewport'));
    await isCollapsed(toasts);
  },
});

// Keyboard focus inside the stack opens it; Escape on the region, which F6
// focuses, closes it again.
export const FocusExpands = meta.story({
  play: async () => {
    const toasts = await showThree();
    part('toast-viewport').focus();
    await isExpanded(toasts);
    await userEvent.keyboard('{Escape}');
    await isCollapsed(toasts);
    await expect(part('toast-viewport')).toHaveFocus();
  },
});

// Escape closes it to the visible count even with focus still on the region.
export const EscapeHidesPastVisible = meta.story({
  args: { visible: 2 },
  play: async () => {
    const toasts = await showThree();
    part('toast-viewport').focus();
    await waitFor(async () => {
      await expect(toasts[2]).not.toHaveAttribute('inert');
    });
    await userEvent.keyboard('{Escape}');
    await isCollapsed(toasts.slice(0, 2));
    await expect(toasts[2]).toHaveAttribute('inert');
  },
});

// isExpanded keeps the stack open without hover or focus, and the timers run.
export const AlwaysExpanded = meta.story({
  args: { isExpanded: true },
  play: async () => {
    const pause = spyOn(demoStore, 'pause');
    const toasts = await showThree();
    await isExpanded(toasts);
    await expect(pause).not.toHaveBeenCalled();
  },
});

const spies: { visible?: ReturnType<typeof spyOn> } = {};

// Past `visible`, a toast waits behind the stack, out of sight and reach,
// its timer held, and moves up when a toast in front closes.
export const VisibleCount = meta.story({
  args: { visible: 2 },
  // Spies before the Toaster mounts and hands the store its count.
  beforeEach: () => {
    spies.visible = spyOn(demoStore, 'setVisible');
  },
  play: async () => {
    await expect(spies.visible).toHaveBeenLastCalledWith(2);
    const toasts = await showThree();
    const [newest, middle, oldest] = toasts;
    await expect(newest).not.toHaveAttribute('aria-hidden');
    await expect(middle).not.toHaveAttribute('aria-hidden');
    await expect(oldest).toHaveAttribute('aria-hidden', 'true');
    await expect(oldest).toHaveAttribute('inert');
    demoStore.dismiss(demoStore.visibleToasts[0]?.key);
    await waitFor(async () => {
      await expect(oldest).not.toHaveAttribute('aria-hidden');
    });
    await expect(oldest).not.toHaveAttribute('inert');
  },
});

// After Escape closes it, moving into a toast or hovering again reopens it.
export const ReopensAfterEscape = meta.story({
  play: async () => {
    const toasts = await showThree();
    part('toast-viewport').focus();
    await userEvent.keyboard('{Escape}');
    await isCollapsed(toasts);
    await userEvent.tab();
    await isExpanded(toasts);
    part('toast-viewport').focus();
    await userEvent.keyboard('{Escape}');
    await isCollapsed(toasts);
    part('toast-viewport').blur();
    await hoverFresh(part('toast-viewport'));
    await isExpanded(toasts);
    // With focus still on the region, leaving and hovering again reopens it.
    part('toast-viewport').focus();
    await userEvent.keyboard('{Escape}');
    await isCollapsed(toasts);
    await userEvent.unhover(part('toast-viewport'));
    await userEvent.hover(part('toast-viewport'));
    await isExpanded(toasts);
  },
});

// Escape on a focused toast closes it, and focus moves to the next one
// rather than falling out of the stack.
export const CloseMovesFocus = meta.story({
  args: { visible: 2 },
  play: async () => {
    const toasts = await showThree();
    toasts[0]?.focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      await expect(document.activeElement).toBe(toasts[1]);
    });
  },
});

// A toast arriving while focus is in the stack doesn't hide the focused one.
export const FocusedStaysShown = meta.story({
  args: { visible: 2 },
  play: async () => {
    const toasts = await showThree();
    // A key React Aria counts (it ignores Shift) puts it in keyboard mode,
    // as Tab or F6 would, whatever an earlier story clicked.
    await userEvent.click(document.body);
    await userEvent.keyboard('{ArrowDown}');
    toasts[1]?.focus();
    demoStore.show('Arrived', forever);
    await waitFor(() => toastTitled('Arrived'));
    await expect(toasts[1]).not.toHaveAttribute('inert');
    await expect(toasts[1]).toHaveFocus();
  },
});

// A click that focuses a toast, such as on its close button, can't reach a
// hidden one, so those stay hidden.
export const ClickKeepsHidden = meta.story({
  args: { visible: 2 },
  play: async () => {
    const toasts = await showThree();
    await userEvent.click(toasts[1] ?? document.body);
    await expect(toasts[1]).toHaveFocus();
    await expect(toasts[2]).toHaveAttribute('aria-hidden', 'true');
    await expect(toasts[2]).toHaveAttribute('inert');
  },
});

// A toast that grows while the stack is open pushes the older ones along.
export const GrowingToast = meta.story({
  args: { isExpanded: true },
  play: async () => {
    const toasts = await showThree('oldest');
    const before = toasts[0]?.offsetHeight ?? 0;
    demoStore.show('Newest', {
      ...forever,
      description: 'Now it has a description.',
      id: demoStore.visibleToasts[0]?.key,
    });
    await waitFor(async () => {
      await expect(toasts[0]?.offsetHeight).toBeGreaterThan(before);
    });
    await isExpanded(toasts);
  },
});

// A tap on a toast's button presses it without holding the stack open: the
// button takes focus, and the stack stays open only while it has focus.
export const TapOnButton = meta.story({
  play: async () => {
    const pause = spyOn(demoStore, 'pause');
    const toasts = await showThree();
    const close = within(toasts[0] ?? document.body).getByRole('button', {
      name: 'Close',
    });
    await userEvent.pointer({ keys: '[TouchA]', target: close });
    await expect(pause).not.toHaveBeenCalledWith('tap');
  },
});

// A tap on a pending action, which stops handling presses, still doesn't
// hold the stack open.
export const TapOnPendingAction = meta.story({
  play: async () => {
    const pause = spyOn(demoStore, 'pause');
    demoStore.show('Archiving', {
      action: {
        label: 'Undo',
        onPress: () => Promise.withResolvers<undefined>().promise,
      },
    });
    const undo = await waitFor(() =>
      within(toastTitled('Archiving')).getByRole('button', { name: 'Undo' }),
    );
    await userEvent.pointer({ keys: '[TouchA]', target: undo });
    await waitFor(async () => {
      await expect(undo).toHaveAttribute('data-pending', 'true');
    });
    await userEvent.pointer({ keys: '[TouchA]', target: undo });
    await expect(pause).not.toHaveBeenCalledWith('tap');
  },
});

// A tapped stack that empties releases its pause.
export const TapReleasedOnEmpty = meta.story({
  play: async () => {
    const resume = spyOn(demoStore, 'resume');
    const toasts = await showThree();
    await userEvent.pointer({ keys: '[TouchA]', target: toasts[0] });
    await isExpanded(toasts);
    await expect(resume).not.toHaveBeenCalled();
    demoStore.dismiss();
    await waitFor(async () => {
      await expect(document.querySelector('[data-slot=toast]')).toBeNull();
    });
    await expect(resume).toHaveBeenCalledWith('tap');
  },
});

// Whether the toast shows whole inside the region.
function doesFit(toast: HTMLElement | undefined) {
  if (!toast) return false;
  const inner = toast.getBoundingClientRect();
  const outer = region().getBoundingClientRect();
  return inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
}

function region() {
  return part('toast-viewport');
}

// Under the sm breakpoint the stack spans the screen; above it, it keeps its
// width in its corner.
export const FullWidthOnPhone = meta.story({
  play: async () => {
    await showThree();
    await expect(region().getBoundingClientRect().width).toBe(384);
    await atViewportWidth(500, async () => {
      await waitFor(async () => {
        await expect(region().getBoundingClientRect().width).toBe(500);
      });
    });
  },
});

// Opens a stack taller than a 200px screen with the keyboard (F6), then
// checks it scrolls from its newest toast to its oldest.
async function scrollsFromNewest(side: 'bottom' | 'top') {
  await parkPointer();
  const toasts = await showThree();
  const [newest, , oldest] = toasts;
  await expect(region()).not.toHaveAttribute('data-scrollable');
  await userEvent.keyboard('{F6}');
  await waitFor(async () => {
    await expect(region()).toHaveAttribute('data-scrollable');
  });
  await Promise.all(toasts.map((toast) => finished(toast)));
  await expect(region()).toHaveFocus();
  await expect(region()).toHaveAttribute('tabindex', '0');
  // The ring sits inside the region's edge, which is the screen's.
  await expect(getComputedStyle(region()).outlineOffset).toBe('-3px');
  const box = region().getBoundingClientRect();
  await expect(box.top).toBeGreaterThanOrEqual(0);
  await expect(box.bottom).toBeLessThanOrEqual(200);
  await expect(doesFit(newest)).toBe(true);
  await expect(doesFit(oldest)).toBe(false);
  region().scrollTop = (side === 'top' ? 1 : -1) * region().scrollHeight;
  await waitFor(async () => {
    await expect(doesFit(oldest)).toBe(true);
  });
}

// An open stack taller than the screen scrolls, starting at the newest
// toast, and its oldest is reachable; the region is then a tab stop.
export const OverflowScrolls = meta.story({
  play: async () => {
    await atViewportSize(400, 200, async () => {
      await scrollsFromNewest('bottom');
    });
  },
});

export const OverflowScrollsTop = meta.story({
  args: { placement: 'top end' },
  play: async () => {
    await atViewportSize(400, 200, async () => {
      await scrollsFromNewest('top');
    });
  },
});

// A screen that shrinks under an open stack, as when a phone turns, makes it
// scroll; the region follows the visible viewport's height.
export const ShrinkAfterMountScrolls = meta.story({
  play: async () => {
    await parkPointer();
    const toasts = await showThree();
    await hoverFresh(region());
    await Promise.all(toasts.map((toast) => finished(toast)));
    await expect(region()).not.toHaveAttribute('data-scrollable');
    // The same width, so the toasts keep their heights.
    await atViewportSize(innerWidth, 200, async () => {
      await waitFor(async () => {
        await expect(region()).toHaveAttribute('data-scrollable');
      });
      await expect(region().style.getPropertyValue('--toaster-viewport')).toBe(
        '200px',
      );
      await expect(region().style.getPropertyValue('--toaster-bottom')).toBe(
        '0px',
      );
      await expect(region().getBoundingClientRect().height).toBe(200);
    });
  },
});

// Tabbing to a toast scrolls it into view.
export const TabScrollsToToast = meta.story({
  play: async () => {
    await atViewportSize(400, 200, async () => {
      await parkPointer();
      const toasts = await showThree();
      const oldest = toasts.at(-1);
      region().focus();
      await waitFor(async () => {
        await expect(region()).toHaveAttribute('data-scrollable');
      });
      await Promise.all(toasts.map((toast) => finished(toast)));
      await expect(doesFit(oldest)).toBe(false);
      oldest?.focus();
      await waitFor(async () => {
        await expect(doesFit(oldest)).toBe(true);
      });
    });
  },
});

// While the stack scrolls, a vertical drag on a toast scrolls it rather than
// swiping; a horizontal swipe is still the toast's.
export const ScrollingStackPansVertically = meta.story({
  play: async () => {
    await atViewportSize(400, 200, async () => {
      await parkPointer();
      const [newest] = await showThree();
      await hoverFresh(region());
      await waitFor(async () => {
        await expect(region()).toHaveAttribute('data-scrollable');
      });
      await expect(newest && getComputedStyle(newest).touchAction).toBe(
        'pan-y pinch-zoom',
      );
      await expect(getComputedStyle(region()).overflowY).toBe('auto');
      await userEvent.unhover(region());
      await waitFor(async () => {
        await expect(region()).not.toHaveAttribute('data-scrollable');
      });
      await expect(newest && getComputedStyle(newest).touchAction).toBe(
        'pinch-zoom',
      );
      // Only an overflowing stack scrolls or clips its height, so a toast
      // swiped out past the region's edge can't make it scrollable, and one
      // sliding into place isn't cut off.
      await expect(getComputedStyle(region()).overflowY).toBe('visible');
      await expect(getComputedStyle(region()).overflowX).toBe('clip');
    });
  },
});
