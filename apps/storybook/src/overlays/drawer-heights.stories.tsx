import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, screen, userEvent } from 'storybook/test';

import {
  DrawerDemo,
  type DrawerDemoProps,
  drawerPart,
  expectShown,
  openedDrawer,
} from './drawer-demo';

const meta = {
  args: { defaultOpen: true, rows: 20 },
  render: (args) => <DrawerDemo {...args} />,
  title: 'Overlays/Drawer/Heights',
} satisfies Meta<DrawerDemoProps>;

export default meta;

type Story = StoryObj<typeof meta>;

// Opens at the first height with the page already dimmed in full.
export const Opening: Story = {
  args: { snapPoints: [200] },
  play: async () => {
    const { dialog } = await openedDrawer();
    await expectShown(dialog, 200);
    await expect(getComputedStyle(drawerPart('backdrop')).opacity).toBe('1');
  },
};

// One snap point is two heights: itself and the whole drawer. Heights count the
// panel's own padding, here 40px above the dialog.
export const OneSnapPoint: Story = {
  args: { className: 'pt-10', handleLabel: 'Resize', snapPoints: [200] },
  play: async () => {
    const { dialog } = await openedDrawer();
    const full = dialog.getBoundingClientRect().height;
    const handle = screen.getByRole('button', { name: 'Resize' });
    await userEvent.click(handle);
    await expectShown(dialog, full);
    await userEvent.click(handle);
    await expectShown(dialog, 160);
  },
};

// The keyboard reaches every height in order, however they're listed, and
// focus stays on the handle. The page behind doesn't scroll.
export const KeyboardSteps: Story = {
  args: { defaultOpen: false, snapPoints: ['60%', 150] },
  play: async () => {
    scrollTo({ behavior: 'instant', top: 500 });
    const trigger = screen.getByRole('button', { name: 'Open filters' });
    trigger.focus({ preventScroll: true });
    await userEvent.keyboard('{Enter}');
    const { dialog } = await openedDrawer();
    const full = dialog.getBoundingClientRect().height;
    await expectShown(dialog, full * 0.6);
    await userEvent.tab();
    const handle = screen.getByRole('button', { name: 'Change height' });
    await expect(handle).toHaveFocus();
    for (const height of [full, 150, full * 0.6, full]) {
      await userEvent.keyboard('{Enter}');
      await expectShown(dialog, height);
    }
    await expect(handle).toHaveFocus();
    await expect(scrollY).toBe(500);
  },
  render: (args) => (
    <>
      <DrawerDemo {...args} />
      <div className="h-1000" />
    </>
  ),
};

// A snap point taller than the drawer counts as its full height, so the
// handle doesn't get stuck on it.
export const TallerThanDrawer: Story = {
  args: { rows: 3, snapPoints: [150, 5000] },
  play: async () => {
    const { dialog } = await openedDrawer();
    const full = dialog.getBoundingClientRect().height;
    const handle = screen.getByRole('button', { name: 'Change height' });
    for (const height of [full, 150]) {
      await userEvent.click(handle);
      await expectShown(dialog, height);
    }
  },
};

// Content shorter than every height leaves the handle nothing to change, so
// it's a button only once the content outgrows one. The page still dims in full.
export const ShorterThanHeights: Story = {
  args: { rows: 1, snapPoints: [400] },
  play: async () => {
    await openedDrawer();
    const name = { name: 'Change height' };
    await expect(screen.queryByRole('button', name)).toBeNull();
    await expect(getComputedStyle(drawerPart('backdrop')).opacity).toBe('1');
    drawerPart('body').style.minHeight = '500px';
    await expect(await screen.findByRole('button', name)).toBeVisible();
  },
};

// Focus moving to a control below the visible part brings it on screen.
export const FocusReveals: Story = {
  args: { rows: 3, snapPoints: [150] },
  play: async () => {
    const { dialog } = await openedDrawer();
    const full = dialog.getBoundingClientRect().height;
    const done = screen.getByRole('button', { name: 'Done' });
    await expect(done.getBoundingClientRect().top).toBeGreaterThan(innerHeight);
    // The handle, Keyword, then Done.
    for (let tabs = 0; tabs < 3; tabs++) await userEvent.tab();
    await expect(done).toHaveFocus();
    await expectShown(dialog, full);
  },
};
