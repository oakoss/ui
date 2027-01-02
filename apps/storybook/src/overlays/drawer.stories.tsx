import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Drawer,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import { type ComponentProps, useEffect, useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { withReducedMotion } from '#/helpers/motion';
import { atViewportSize, phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import { stayedOpen } from './dialog-demo';
import {
  drawerClosed,
  DrawerDemo,
  type DrawerDemoProps,
  drawerPart,
  expectShown,
  openedDrawer,
  scrollerOf,
} from './drawer-demo';
import { slowTimeout, wait } from './overlay-test';

const meta = preview
  .type<{ args: DrawerDemoProps }>()
  .meta({
    args: { defaultOpen: true },
    render: (args) => <DrawerDemo {...args} />,
    title: 'Overlays/Drawer',
  });

// Spans the bottom edge, fits its content, and dims the page.
export const Default = meta.story({
  play: async () => {
    const { dialog, panel } = await openedDrawer();
    const box = dialog.getBoundingClientRect();
    await expect(Math.round(box.bottom)).toBe(innerHeight);
    await expect(box.top).toBeGreaterThan(innerHeight / 2);
    await expect(box.width).toBe(innerWidth);
    await expect(getComputedStyle(panel).borderTopLeftRadius).not.toBe('0px');
    const backdrop = getComputedStyle(drawerPart('backdrop'));
    await expect(backdrop.opacity).toBe('1');
    await expect(backdrop.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    // With one height there's nothing for the handle to do.
    await expect(
      screen.queryByRole('button', { name: 'Change height' }),
    ).toBeNull();
    const slots = [...dialog.querySelectorAll<HTMLElement>('[data-slot]')].map(
      (element) => element.dataset.slot,
    );
    await expect(slots).toEqual(
      expect.arrayContaining([
        'drawer-handle',
        'drawer-header',
        'drawer-title',
        'drawer-description',
        'drawer-body',
        'drawer-footer',
        'drawer-close',
      ]),
    );
  },
});

export const Phone = meta.story({
  globals: phoneViewport,
  play: async () => {
    const { dialog } = await openedDrawer();
    await expect(dialog.getBoundingClientRect().width).toBe(innerWidth);
  },
});

export const CloseReturnsFocus = meta.story({
  args: { defaultOpen: false },
  play: async () => {
    const trigger = screen.getByRole('button', { name: 'Open filters' });
    const closers = [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(screen.getByRole('button', { name: 'Close' })),
      () => userEvent.click(screen.getByRole('button', { name: 'Done' })),
      () => userEvent.click(drawerPart('overlay'), { skipHover: true }),
    ];
    for (const close of closers) {
      await userEvent.click(trigger);
      await openedDrawer();
      await close();
      await drawerClosed();
      await waitFor(async () => {
        await expect(trigger).toHaveFocus();
      });
    }
  },
});

// A swipe is the browser scrolling the drawer off screen, so scrolling it
// there stands in for one. The backdrop fades as it goes.
export const SwipeCloses = meta.story({
  args: { onOpenChange: fn<(isOpen: boolean) => void>() },
  play: async ({ args }) => {
    const { dialog } = await openedDrawer();
    const scroller = scrollerOf(dialog);
    const backdrop = drawerPart('backdrop');
    scroller.style.scrollSnapType = 'none';
    scroller.scrollTop -= dialog.getBoundingClientRect().height / 2;
    await waitFor(async () => {
      const { opacity } = getComputedStyle(backdrop);
      await expect(Number(opacity)).toBeCloseTo(0.5, 1);
    });
    scroller.scrollTop = 0;
    await drawerClosed();
    await expect(args.onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  },
});

// A screen that grows by more than the drawer's height, as a phone turned
// upright does, leaves it open.
export const Grows = meta.story({
  args: { rows: 0 },
  play: async () => {
    const { dialog } = await openedDrawer();
    const { height } = dialog.getBoundingClientRect();
    const typed = screen.getByLabelText('Keyword');
    // The second and last come back before the drawer has measured it.
    for (const [field, ms] of [
      [null, 400],
      [null, 100],
      [typed, 400],
      [typed, 100],
    ] as const) {
      if (field) await userEvent.click(field);
      await atViewportSize(innerWidth, 400, () => wait(ms));
      await wait(400);
      await expect(dialog).toBeVisible();
      await expect(dialog.getBoundingClientRect().height).toBe(height);
      await expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(
        innerHeight,
      );
    }
  },
});

export const PreventDismissal = meta.story({
  args: { preventDismissal: true },
  play: async () => {
    const { dialog, overlay } = await openedDrawer();
    await userEvent.click(overlay, { skipHover: true });
    await userEvent.keyboard('{Escape}');
    scrollerOf(dialog).scrollTop = 0;
    await stayedOpen(overlay);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await drawerClosed();
  },
});

export const CloseLabel = meta.story({
  args: { closeLabel: 'Fermer' },
  play: async () => {
    await openedDrawer();
    await expect(screen.getByRole('button', { name: 'Fermer' })).toBeVisible();
  },
});

export const WithoutCloseButton = meta.story({
  args: { showCloseButton: false },
  play: async () => {
    await openedDrawer();
    await expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  },
});

// The labels reach the dialog; `className` styles the panel.
export const Untitled = meta.story({
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    await expect(dialog).toHaveAccessibleDescription('Settings go here.');
    await expect(getComputedStyle(drawerPart('content')).paddingTop).toBe(
      '8px',
    );
  },
  render: () => (
    <Drawer
      aria-describedby="settings-note"
      aria-label="Settings"
      className="pt-2"
      defaultOpen
    >
      <p id="settings-note">Settings go here.</p>
    </Drawer>
  ),
});

export const RightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: async () => {
    const { dialog } = await openedDrawer();
    const close = screen.getByRole('button', { name: 'Close' });
    await expect(close.getBoundingClientRect().left).toBeLessThan(
      innerWidth / 2,
    );
    await expect(dialog.getBoundingClientRect().left).toBe(0);
  },
});

// The body scrolls between the header and footer, and a strip of the page
// stays to tap.
export const TallBody = meta.story({
  args: { rows: 60 },
  play: async () => {
    const { dialog } = await openedDrawer();
    const body = drawerPart('body');
    await expect(Math.round(dialog.getBoundingClientRect().top)).toBe(32);
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    await expect(body).toHaveAttribute('tabindex', '0');
    await expectOnScreen(screen.getByText('Filters'));
    await expectOnScreen(screen.getByRole('button', { name: 'Done' }));
  },
});

// With no DrawerBody, everything under the handle scrolls together, and the
// close button stays put.
export const TallWithoutBody = meta.story({
  args: { rows: 60, withBody: false },
  play: async () => {
    await openedDrawer();
    const done = screen.getByRole('button', { name: 'Done' });
    const contents = drawerPart('footer').parentElement;
    if (!contents) throw new TypeError('No contents');
    await expect(contents.scrollHeight).toBeGreaterThan(contents.clientHeight);
    await expect(contents).toHaveAttribute('tabindex', '0');
    contents.scrollTop = contents.scrollHeight;
    await expectOnScreen(done);
    await expectOnScreen(screen.getByRole('button', { name: 'Close' }));
  },
});

// A phone on its side leaves the body no room of its own, so it scrolls with
// the header and footer.
export const ShortScreen = meta.story({
  args: { rows: 20 },
  play: async () => {
    await openedDrawer();
    await atViewportSize(800, 360, async () => {
      const body = drawerPart('body');
      await expect(body.scrollHeight).toBe(body.clientHeight);
      const done = screen.getByRole('button', { name: 'Done' });
      done.scrollIntoView({ block: 'nearest' });
      await expectOnScreen(done);
    });
    // The drawer keeps some room below it for a moment after the screen grows.
    await wait(400);
  },
});

// The handle changes the height at once, without the slide.
export const ReducedMotion = meta.story({
  args: { defaultOpen: false, rows: 20, snapPoints: [200] },
  play: async () => {
    await withReducedMotion(async () => {
      await userEvent.click(
        screen.getByRole('button', { name: 'Open filters' }),
      );
      const { dialog } = await openedDrawer();
      await expectShown(dialog, 200);
      const handle = screen.getByRole('button', { name: 'Change height' });
      await userEvent.click(handle);
      const { bottom } = dialog.getBoundingClientRect();
      await expect(Math.round(bottom)).toBe(innerHeight);
      await userEvent.keyboard('{Escape}');
      await drawerClosed();
    });
  },
});

// The edge and the handle are borders, which forced colors repaint.
export const ForcedColors = meta.story({
  args: { snapPoints: [150] },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    const { panel } = await openedDrawer();
    const handle = screen.getByRole('button', { name: 'Change height' });
    const pill = handle.firstElementChild;
    if (!pill) throw new TypeError('No pill');
    const canvas = getComputedStyle(document.body).backgroundColor;
    for (const element of [panel, pill]) {
      const style = getComputedStyle(element);
      await expect(style.borderTopWidth).not.toBe('0px');
      await expect(style.borderTopColor).not.toBe(canvas);
    }
  },
  tags: ['forced-colors'],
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
  args: { defaultOpen: false },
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
  args: { defaultOpen: false },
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
      await expect(bottomOf(screen.getByRole('dialog'))).toBe(innerHeight);
      await userEvent.keyboard('{Escape}');
      await drawerClosed();
    }
  },
});

// Stopped over and over, as by an app that updates more than once.
export const SlideKeptStill = meta.story({
  args: { defaultOpen: false, rows: 60 },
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
  args: { defaultOpen: false },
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
  args: { defaultOpen: false },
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

async function expectOnScreen(element: HTMLElement) {
  await waitFor(
    async () => {
      const { bottom, top } = element.getBoundingClientRect();
      await expect(top).toBeGreaterThanOrEqual(0);
      await expect(Math.floor(bottom)).toBeLessThanOrEqual(innerHeight);
    },
    { timeout: slowTimeout },
  );
}
