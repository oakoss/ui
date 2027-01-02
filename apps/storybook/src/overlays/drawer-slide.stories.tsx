import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Drawer,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import { type ComponentProps, useEffect, useState } from 'react';
import { expect, fn, screen, spyOn, userEvent, waitFor } from 'storybook/test';

import { atViewportSize } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import {
  drawerClosed,
  DrawerDemo,
  type DrawerDemoProps,
  drawerPart,
  openedDrawer,
  scrollerOf,
} from './drawer-demo';
import { wait } from './overlay-test';

// How a drawer slides in and out, whatever gets in its way.
const meta = preview
  .type<{ args: DrawerDemoProps }>()
  .meta({
    args: { defaultOpen: false },
    render: (args) => <DrawerDemo {...args} />,
    title: 'Overlays/Drawer/Slide',
  });

// A button that turns disabled as its drawer leaves, as Save does, loses focus.
// The drawer still goes.
export const SaveTurnsOff = meta.story({
  play: async () => {
    await openedDrawer(/Edit/u);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await drawerClosed();
  },
  render: function Render() {
    const [isSaving, setIsSaving] = useState(false);
    return (
      <DrawerTrigger defaultOpen>
        <Button>Edit</Button>
        <Drawer>
          <DrawerTitle>Edit record</DrawerTitle>
          <Button
            isDisabled={isSaving}
            onPress={() => {
              setTimeout(() => setIsSaving(true), 50);
            }}
            slot="close"
          >
            Save
          </Button>
        </Drawer>
      </DrawerTrigger>
    );
  },
});

// Whatever sets the scroll position, even to what it was, stops the slide with
// no end event, and React Aria waits for one. The drawer still opens and closes.
export const SlideInterrupted = meta.story({
  play: async () => {
    const button = screen.getByRole('button', { name: 'Open filters' });
    await userEvent.click(button);
    const opened = await openedDrawer();
    const rest = topOf(opened.dialog);
    await userEvent.keyboard('{Escape}');
    await drawerClosed();
    for (const after of [0, 60, 120]) {
      await userEvent.click(button);
      await wait(after);
      interrupt();
      const { dialog } = await openedDrawer();
      await waitFor(() => expect(dialog).toContainElement(focused()));
      await expect(Math.abs(topOf(dialog) - rest)).toBeLessThan(2);
      await userEvent.keyboard('{Escape}');
      await wait(after);
      interrupt();
      await drawerClosed();
      await waitFor(() => expect(button).toHaveFocus());
    }
  },
});

// Stopped early, a tall one is nearer to closed, where it would snap.
export const SlideInterruptedTall = SlideInterrupted.extend({
  args: { rows: 60 },
});

export const SlideInterruptedAtSnapPoint = SlideInterrupted.extend({
  args: { snapPoints: [200] },
});

// Scrolled somewhere else as it opens, as by a mouse wheel, it still comes to
// rest in place.
export const ScrolledWhileOpening = meta.story({
  play: async () => {
    const button = screen.getByRole('button', { name: 'Open filters' });
    for (const by of [-60, 60]) {
      await userEvent.click(button);
      // Well in view: one scrolled off screen again counts as swiped shut.
      await waitFor(
        () =>
          expect(topOf(drawerPart('content'))).toBeLessThan(innerHeight - 100),
        { interval: 5 },
      );
      document
        .querySelector('[data-sheet-scroll]')
        ?.scrollBy({ behavior: 'instant', top: by });
      await wait(900);
      const bottom = bottomOf(screen.getByRole('dialog'));
      await expect(Math.abs(bottom - innerHeight)).toBeLessThan(2);
      await userEvent.keyboard('{Escape}');
      await drawerClosed();
    }
  },
});

// Stopped over and over, as by an app that updates more than once.
export const SlideKeptStill = meta.story({
  args: { rows: 60 },
  play: async () => {
    const button = screen.getByRole('button', { name: 'Open filters' });
    await userEvent.click(button);
    await keepStill(60);
    const { dialog } = await openedDrawer();
    await expect(bottomOf(dialog)).toBe(innerHeight);
    await userEvent.keyboard('{Escape}');
    await keepStill(20);
    await drawerClosed();
  },
});

// Stopped on its last step, it's in place, and nothing says so.
export const SlideEndUnsaid = meta.story({
  beforeEach: withoutScrollEnd,
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Open filters' }));
    await openedDrawer();
    await userEvent.keyboard('{Escape}');
    await drawerClosed();
  },
});

// A finger on the drawer as it opens stops it too, and it stays under it.
export const HeldWhileOpening = meta.story({
  // With an end, the browser would snap a drawer no real finger holds.
  beforeEach: withoutScrollEnd,
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Open filters' }));
    await wait(60);
    const overlay = drawerPart('overlay');
    overlay.dispatchEvent(new Event('touchstart', { bubbles: true }));
    interrupt();
    await wait(50);
    const { top } = drawerPart('content').getBoundingClientRect();
    await wait(500);
    await expect(
      Math.abs(drawerPart('content').getBoundingClientRect().top - top),
    ).toBeLessThan(2);
    overlay.dispatchEvent(new Event('touchend', { bubbles: true }));
    await openedDrawer();
  },
});

function focused() {
  const { activeElement } = document;
  return activeElement instanceof HTMLElement ? activeElement : null;
}

function interrupt() {
  const scroller = document.querySelector('[data-sheet-scroll]');
  if (scroller) scroller.scrollTop = Math.round(scroller.scrollTop);
}

async function keepStill(after: number) {
  await wait(after);
  for (let times = 0; times < 24; times += 1) {
    interrupt();
    await wait(16);
  }
}

function swallow(event: Event) {
  if (event.isTrusted) event.stopImmediatePropagation();
}

function topOf(element: HTMLElement) {
  return element.getBoundingClientRect().top;
}

function withoutScrollEnd() {
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  addEventListener('scrollend', swallow, options);
  return () => controller.abort();
}

const onOpenChange = fn<(isOpen: boolean) => void>();

// Tells the app around a drawer to open or close it.
const app = new EventTarget();
function AppDrawer({
  isTall = false,
  ...props
}: { isTall?: boolean } & Omit<ComponentProps<typeof Drawer>, 'children'>) {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const open = () => setIsOpen(true);
    const close = () => setIsOpen(false);
    app.addEventListener('open', open);
    app.addEventListener('close', close);
    return () => {
      app.removeEventListener('open', open);
      app.removeEventListener('close', close);
    };
  }, []);
  return (
    <Drawer
      {...props}
      isOpen={isOpen}
      onOpenChange={(next) => {
        onOpenChange(next);
        setIsOpen(next);
      }}
    >
      <DrawerTitle>Edit record</DrawerTitle>
      <div className={isTall ? 'h-140' : 'h-60'} />
    </Drawer>
  );
}

async function appOpens() {
  tellApp('open');
  const { dialog } = await openedDrawer(/Edit/u);
  onOpenChange.mockClear();
  return dialog;
}

// Open to stay, at rest where it was, and still easy to swipe and close.
async function cameBack(bottom: number) {
  await wait(900);
  const dialog = screen.getByRole('dialog');
  await expect(Math.abs(bottomOf(dialog) - bottom)).toBeLessThan(2);
  const style = getComputedStyle(scrollerOf(dialog));
  await expect(style.overflowY).toBe('auto');
  await expect(style.scrollSnapType).toBe('y mandatory');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  await drawerClosed();
  return dialog;
}

function tellApp(what: 'close' | 'open') {
  app.dispatchEvent(new Event(what));
}

// Opened again by the app while it closes, it comes back. It can be gone by the
// later ones, which then open a new drawer.
export const ReopenedWhileClosing = meta.story({
  play: async () => {
    for (const after of [0, 20, 80, 140]) {
      const bottom = bottomOf(await appOpens());
      tellApp('close');
      await wait(after);
      tellApp('open');
      await cameBack(bottom);
      await expect(onOpenChange).toHaveBeenCalledOnce();
    }
  },
  render: () => <AppDrawer />,
});

export const ReopenedAtSnapPoint = ReopenedWhileClosing.extend({
  render: () => <AppDrawer snapPoints={[200]} />,
});

export const ReopenedUndismissable = ReopenedWhileClosing.extend({
  render: () => <AppDrawer preventDismissal />,
});

// Swiped away from a partial height, it closes, and the app hears of it.
export const SwipedFromSnapPoint = meta.story({
  play: async () => {
    const dialog = await appOpens();
    scrollerOf(dialog).scrollTo({ behavior: 'smooth', top: 0 });
    await drawerClosed();
    await expect(onOpenChange).toHaveBeenCalledWith(false);
  },
  render: () => <AppDrawer snapPoints={[200]} />,
});

// On a phone with fractions of a pixel, React Aria can miss the drawer leaving.
export const SwipeMissed = SwipedFromSnapPoint.extend({
  beforeEach: () => {
    spyOn(IntersectionObserver.prototype, 'observe').mockReturnValue();
  },
});

// An app that won't close it, as with changes to save, gets it back where it was.
export const SwipeRefused = meta.story({
  beforeEach: () => {
    onOpenChange.mockClear();
  },
  play: async () => {
    const { dialog } = await openedDrawer(/Edit/u);
    const rest = topOf(dialog);
    scrollerOf(dialog).scrollTo({ behavior: 'smooth', top: 0 });
    await waitFor(() => expect(topOf(dialog)).toBeGreaterThan(innerHeight));
    // Stopped on its way back, it goes on.
    await waitFor(() => expect(topOf(dialog)).toBeLessThan(innerHeight - 9), {
      interval: 5,
    });
    interrupt();
    await waitFor(
      () => expect(Math.abs(topOf(dialog) - rest)).toBeLessThan(2),
      { timeout: 3000 },
    );
    await expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  },
  render: () => (
    <Drawer isOpen onOpenChange={onOpenChange}>
      <DrawerTitle>Edit record</DrawerTitle>
      <div className="h-60" />
    </Drawer>
  ),
});

export const SwipeRefusedAtSnapPoint = SwipeRefused.extend({
  render: () => (
    <Drawer isOpen onOpenChange={onOpenChange} snapPoints={[200]}>
      <DrawerTitle>Edit record</DrawerTitle>
      <div className="h-60" />
    </Drawer>
  ),
});

// Brought back to the height it was pulled up to, not the one it opened at.
export const SwipeRefusedAtFullHeight = SwipeRefusedAtSnapPoint.extend({
  play: async () => {
    const { dialog } = await openedDrawer(/Edit/u);
    await userEvent.click(
      screen.getByRole('button', { name: 'Change height' }),
    );
    await waitFor(() => expect(bottomOf(dialog)).toBe(innerHeight));
    await wait(200);
    scrollerOf(dialog).scrollTo({ behavior: 'smooth', top: 0 });
    await waitFor(() => expect(topOf(dialog)).toBeGreaterThan(innerHeight));
    await waitFor(
      () => expect(Math.abs(bottomOf(dialog) - innerHeight)).toBeLessThan(2),
      { timeout: 3000 },
    );
    await expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  },
});

// Off screen in one step, before React Aria looks: the app still hears once.
export const SwipeRefusedFast = SwipeRefused.extend({
  play: async () => {
    const { dialog } = await openedDrawer(/Edit/u);
    const rest = topOf(dialog);
    await wait(200);
    scrollerOf(dialog).scrollTo({ behavior: 'instant', top: 0 });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
    await waitFor(
      () => expect(Math.abs(topOf(dialog) - rest)).toBeLessThan(2),
      { timeout: 3000 },
    );
    await expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  },
});

// A screen that grows, as a phone turned upright, leaves one at a partial height
// open.
export const GrowsAtSnapPoint = meta.story({
  play: async () => {
    await atViewportSize(innerWidth, 600, async () => {
      const dialog = await appOpens();
      await wait(200);
      await atViewportSize(innerWidth, 900, async () => {
        await wait(600);
        await expect(onOpenChange).not.toHaveBeenCalled();
        await expect(Math.abs(innerHeight - topOf(dialog) - 200)).toBeLessThan(
          2,
        );
      });
    });
  },
  render: () => <AppDrawer snapPoints={[200]} />,
});

// The screen gets shorter meanwhile, by more than the drawer's height: a browser
// snaps one that's out by less back into place.
export const ReopenedOnShorterScreen = meta.story({
  play: async () => {
    const dialog = await appOpens();
    tellApp('close');
    await atViewportSize(innerWidth, innerHeight - 400, async () => {
      tellApp('open');
      await expect(await cameBack(innerHeight)).toBe(dialog);
    });
  },
  render: () => <AppDrawer />,
});

// Swiped away, then opened again by the app before it's gone. A short one would
// snap back open by itself.
export const ReopenedAfterSwipe = meta.story({
  play: async () => {
    const dialog = await appOpens();
    onOpenChange.mockImplementationOnce(() => {
      setTimeout(() => tellApp('open'), 20);
    });
    scrollerOf(dialog).scrollTo({ behavior: 'smooth', top: 0 });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    await cameBack(innerHeight);
  },
  render: () => <AppDrawer isTall />,
});

function bottomOf(element: HTMLElement) {
  return Math.round(element.getBoundingClientRect().bottom);
}
