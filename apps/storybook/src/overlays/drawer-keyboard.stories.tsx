import { expect, screen, userEvent, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';
import {
  drawerClosed,
  DrawerDemo,
  type DrawerDemoProps,
  openedDrawer,
} from './drawer-demo';
import { wait } from './overlay-test';

// A file of its own: once React Aria has seen a keyboard, it expects one for as
// long as the page lives, which changes how later drawers open and close.
const meta = preview.type<{ args: DrawerDemoProps }>().meta({
  args: { defaultOpen: true, hasKeyboardRoom: false },
  beforeEach: () => {
    const page = document.createElement('div');
    page.style.height = '3000px';
    document.body.append(page);
    return () => {
      if (visualViewport) Reflect.deleteProperty(visualViewport, 'height');
      page.remove();
    };
  },
  render: (args) => <DrawerDemo {...args} />,
  title: 'Overlays/Drawer/Keyboard',
});

const scrollPage = (top: number) => scrollTo({ behavior: 'instant', top });

const topOf = (element: HTMLElement) => element.getBoundingClientRect().top;

// Closes the drawer with the page where the app left it.
async function closedInPlace() {
  const { scrollY: top } = globalThis;
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
  await drawerClosed();
  await expect(scrollY).toBe(top);
}

// Covers the bottom of the screen as a keyboard does; null uncovers it.
function setKeyboard(height: null | number) {
  if (!visualViewport) throw new TypeError('No visual viewport');
  if (height === null) Reflect.deleteProperty(visualViewport, 'height');
  else {
    Object.defineProperty(visualViewport, 'height', {
      configurable: true,
      value: innerHeight - height,
    });
  }
  visualViewport.dispatchEvent(new Event('resize'));
}

// With nobody typing, a scroll is the app's: the drawer stays on screen, and
// the page stays where it was put.
export const FollowsTheApp = meta.story({
  play: async () => {
    const { dialog } = await openedDrawer();
    const top = topOf(dialog);
    scrollPage(5);
    await waitFor(() => expect(topOf(dialog)).toBe(top));
    await closedInPlace();
  },
});

// Safari scrolls the page up for the keyboard. The drawer goes with it, though
// it renders after, and both come back once nobody's typing.
export const HoldsWhileTyping = meta.story({
  play: async () => {
    const { dialog } = await openedDrawer();
    const { height, top } = dialog.getBoundingClientRect();
    await userEvent.click(screen.getByRole('textbox', { name: 'Keyword' }));
    scrollPage(200);
    setKeyboard(300);
    await wait(200);
    await expect(topOf(dialog)).toBe(top - 200);
    await expect(dialog.getBoundingClientRect().height).toBe(height);
    screen.getByRole('button', { name: 'Done' }).focus();
    setKeyboard(null);
    await waitFor(() => expect(scrollY).toBe(0));
    await expect(topOf(dialog)).toBe(top);
    // The typing is over, so a scroll is the app's again. A resize any closer to
    // the drawer closing can stop React Aria's exit scroll.
    await wait(500);
    scrollPage(5);
    await waitFor(() => expect(topOf(dialog)).toBe(top));
    await closedInPlace();
  },
});
