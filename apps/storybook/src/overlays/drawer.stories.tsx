import { Drawer } from '@oakoss/ui/components/ui/overlays/drawer';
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

// Safari on an iPhone doesn't snap the drawer back in place as the screen turns,
// so one left to itself would rest too low.
export const TurnedUpright = meta.story({
  args: { snapPoints: [150] },
  play: async () => {
    const { dialog } = await openedDrawer();
    await expectShown(dialog, 150);
    await userEvent.click(
      screen.getByRole('button', { name: 'Change height' }),
    );
    const { height } = dialog.getBoundingClientRect();
    await expectShown(dialog, height);
    await wait(200);
    scrollerOf(dialog).style.scrollSnapType = 'none';
    await atViewportSize(innerWidth, innerHeight + 200, async () => {
      await wait(400);
      await expectShown(dialog, height);
    });
  },
});

// A slide that's under way as the screen settles runs to its end.
export const TurnedMidSlide = meta.story({
  args: { snapPoints: [150] },
  play: async () => {
    const { dialog } = await openedDrawer();
    await expectShown(dialog, 150);
    visualViewport?.dispatchEvent(new Event('resize'));
    await wait(100);
    await userEvent.click(
      screen.getByRole('button', { name: 'Change height' }),
    );
    await wait(600);
    await expectShown(dialog, dialog.getBoundingClientRect().height);
  },
});

// Zooming in on an iPhone shrinks `innerHeight`, and the drawer stays put.
export const MovedZoomedIn = meta.story({
  args: { snapPoints: [150] },
  play: async () => {
    const { dialog } = await openedDrawer();
    await expectShown(dialog, 150);
    const screenHeight = innerHeight;
    const shown = () => screenHeight - dialog.getBoundingClientRect().top;
    const real = Object.getOwnPropertyDescriptor(globalThis, 'innerHeight');
    Object.defineProperty(globalThis, 'innerHeight', {
      configurable: true,
      value: screenHeight / 2,
    });
    try {
      const handle = screen.getByRole('button', { name: 'Change height' });
      for (const height of [dialog.getBoundingClientRect().height, 150]) {
        // `userEvent` moves focus here, and React Aria may raise the drawer for it.
        handle.click();
        await wait(800);
        await expect(Math.abs(shown() - height)).toBeLessThanOrEqual(1);
      }
    } finally {
      if (real) Object.defineProperty(globalThis, 'innerHeight', real);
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
