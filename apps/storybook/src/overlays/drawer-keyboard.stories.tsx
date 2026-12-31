import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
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
  args: { defaultOpen: true },
  beforeEach: () => {
    const page = document.createElement('div');
    page.style.height = '3000px';
    document.body.append(page);
    return () => {
      if (visualViewport) {
        Reflect.deleteProperty(visualViewport, 'height');
        Reflect.deleteProperty(visualViewport, 'scale');
      }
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

const keyboard = 400;

const fieldOf = (name: string) => screen.getByRole('textbox', { name });

// Opens the keyboard on a field, then checks that it and Done clear what the
// keyboard covers, with room for Safari's floating address.
async function typing(name: string, scroll: () => Promise<void> | void) {
  const { dialog } = await openedDrawer();
  const { top } = dialog.getBoundingClientRect();
  await userEvent.click(fieldOf(name));
  await scroll();
  await wait(300);
  const seen = innerHeight - keyboard;
  const box = fieldOf(name).getBoundingClientRect();
  await expect(box.top).toBeGreaterThan(0);
  await expect(box.bottom).toBeLessThan(seen);
  const done = screen.getByRole('button', { name: 'Done' });
  await expect(done.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    seen - 24,
  );
  return { dialog, done, top };
}

// Safari on iPhone scrolls the page up for the keyboard when a field's text is
// tapped, and not when script focuses it. The field clears the keyboard either
// way, here from the end of a long drawer.
export const PageStays = meta.story({
  play: async () => {
    await typing('Notes', () => setKeyboard(keyboard));
  },
  render: () => (
    <DrawerTrigger defaultOpen>
      <Button>Open filters</Button>
      <Drawer>
        <DrawerTitle>Filters</DrawerTitle>
        <DrawerBody>
          <div className="h-500" />
          <TextField label="Notes" />
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose>Done</DrawerClose>
        </DrawerFooter>
      </Drawer>
    </DrawerTrigger>
  ),
});

export const PageScrolls = meta.story({
  play: async () => {
    await typing('Keyword', () => {
      scrollPage(keyboard);
      setKeyboard(keyboard);
    });
  },
});

// The room shrinks by what the page scrolls after it was made.
export const PageScrollsLate = meta.story({
  play: async () => {
    const { dialog } = await openedDrawer();
    const { height } = dialog.getBoundingClientRect();
    await typing('Keyword', async () => {
      setKeyboard(keyboard);
      await wait(400);
      scrollPage(250);
    });
    await expect(dialog.getBoundingClientRect().height).toBe(
      height + keyboard - 250 + 24,
    );
  },
});

// Zooming in shrinks the view too, with nothing covered.
export const Zoomed = meta.story({
  play: async () => {
    const { dialog } = await openedDrawer();
    const { height } = dialog.getBoundingClientRect();
    await userEvent.click(fieldOf('Keyword'));
    if (!visualViewport) throw new TypeError('No visual viewport');
    Object.defineProperty(visualViewport, 'scale', {
      configurable: true,
      value: 2,
    });
    setKeyboard(innerHeight / 2);
    await wait(300);
    await expect(dialog.getBoundingClientRect().height).toBe(height);
  },
});

// A field focused again clears the keyboard too, once the drawer has slid back
// with the page still scrolled.
export const FocusedAgain = meta.story({
  play: async () => {
    const { done } = await typing('Keyword', () => {
      scrollPage(200);
      setKeyboard(keyboard);
    });
    done.focus();
    await wait(400);
    fieldOf('Keyword').focus();
    await wait(400);
    await expect(
      fieldOf('Keyword').getBoundingClientRect().bottom,
    ).toBeLessThan(innerHeight - keyboard);
    await expect(done.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      innerHeight - keyboard - 24,
    );
  },
});

// Everything goes back once the keyboard has gone, and a scroll is the app's
// again.
export const ComesBack = meta.story({
  play: async () => {
    const { dialog, done, top } = await typing('Keyword', () => {
      scrollPage(200);
      setKeyboard(keyboard);
    });
    done.focus();
    // The drawer slides back first, and the page only once the keyboard has gone,
    // since Safari's toolbar moves with a page that scrolls up.
    await wait(400);
    await expect(scrollY).toBe(200);
    setKeyboard(null);
    await waitFor(() => expect(scrollY).toBe(0));
    await waitFor(() => expect(topOf(dialog)).toBe(top));
    scrollPage(5);
    await waitFor(() => expect(topOf(dialog)).toBe(top));
    await closedInPlace();
  },
});

// The keyboard goes as Done is pressed, which used to stop the drawer closing.
export const ClosesWithKeyboard = meta.story({
  play: async () => {
    const { done } = await typing('Keyword', () => setKeyboard(keyboard));
    await userEvent.click(done);
    setKeyboard(null);
    await drawerClosed();
  },
});
