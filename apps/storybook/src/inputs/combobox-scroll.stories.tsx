import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { expect, userEvent, waitFor } from 'storybook/test';

import { wait } from '#/helpers/announcer';

import preview from '../../.storybook/preview';
import { openedList } from './combobox-test';

const meta = preview.meta({
  args: {
    children: ['Apple', 'Pear', 'Peach'].map((name) => (
      <ComboboxItem id={name} key={name}>
        {name}
      </ComboboxItem>
    )),
    label: 'Fruit',
  },
  component: Combobox,
  decorators: [
    (Field) => (
      <>
        <div
          className="flex h-screen flex-col justify-end pb-12"
          data-testid="page"
        >
          <Field />
        </div>
        <div className="h-screen" />
      </>
    ),
  ],
  title: 'Inputs/Combobox/Scroll',
});

// A finger's first movement, and the resize Mobile Safari reports before the
// scroll that moves the page.
async function drag(element: Element, page: HTMLElement, below: string) {
  element.dispatchEvent(new Event('touchmove', { bubbles: true }));
  await wait(20);
  page.style.paddingBottom = below;
  visualViewport?.dispatchEvent(new Event('resize'));
  await wait(20);
}

// Stands in for a phone's visual viewport until the returned function runs.
function fakeViewport(values: Record<string, number>) {
  const view = visualViewport;
  if (!view) throw new Error('No visual viewport');
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(view, name, { configurable: true, value });
  }
  return () => {
    for (const name of Object.keys(values)) Reflect.deleteProperty(view, name);
  };
}

// A list with no room below opens above, and moves below once a scroll that
// makes room there has stopped.
export const ScrolledToRoom = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'pe');
    const { popover } = await openedList();
    await expect(popover).toHaveAttribute('data-placement', 'top');
    for (let step = 1; step <= 6; step += 1) {
      const scrolled = new Promise((resolve) => {
        addEventListener('scroll', resolve, { once: true });
      });
      scrollTo(0, (step * innerHeight) / 10);
      await scrolled;
      await wait(20);
      // React Aria places the list on a resize, which Mobile Safari reports
      // as the page scrolls.
      visualViewport?.dispatchEvent(new Event('resize'));
      await expect(popover).toHaveAttribute('data-placement', 'top');
    }
    await waitFor(() =>
      expect(popover).toHaveAttribute('data-placement', 'bottom'),
    );
    await expect(input).toHaveValue('pe');
  },
});

// Mobile Safari reports a resize before the scroll a finger starts. A finger on
// the list scrolls only its options.
export const Dragged = meta.story({
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'pe');
    const { popover } = await openedList();
    await expect(popover).toHaveAttribute('data-placement', 'top');
    const page = canvas.getByTestId('page');
    await drag(document.body, page, '60vh');
    await expect(popover).toHaveAttribute('data-placement', 'top');
    await waitFor(() =>
      expect(popover).toHaveAttribute('data-placement', 'bottom'),
    );
    await drag(popover, page, '');
    await waitFor(
      () => expect(popover).toHaveAttribute('data-placement', 'top'),
      { interval: 10, timeout: 100 },
    );
  },
});

// A phone's keyboard covers the bottom of the page and shrinks only the visual
// viewport. The list hides while its field is outside that, but not while the
// page is zoomed, which shrinks it too.
export const BehindKeyboard = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, 'pe');
    const { popover } = await openedList();
    const visibility = () => getComputedStyle(popover).visibility;
    const half = innerHeight / 2;
    const keyboard = { height: half, offsetTop: 0, pageTop: 0, scale: 1 };
    const stop = fakeViewport(keyboard);
    try {
      await waitFor(() => expect(visibility()).toBe('hidden'));
      fakeViewport({ ...keyboard, offsetTop: half, pageTop: half });
      await waitFor(() => expect(visibility()).toBe('visible'));
      // Safari's boxes count from the visible part, whatever offsetTop says.
      fakeViewport({ ...keyboard, offsetTop: half });
      await waitFor(() => expect(visibility()).toBe('hidden'));
      fakeViewport({ ...keyboard, scale: 2 });
      await waitFor(() => expect(visibility()).toBe('visible'));
      fakeViewport({ ...keyboard, pageTop: innerHeight });
      await waitFor(() => expect(visibility()).toBe('hidden'));
      // An app lifts the field above the keyboard, and nothing scrolls.
      fakeViewport(keyboard);
      canvas.getByTestId('page').style.paddingBottom = '70vh';
      await waitFor(() => expect(visibility()).toBe('visible'));
      await expect(input).toHaveValue('pe');
    } finally {
      stop();
    }
  },
});

// An app moves the field, as above a keyboard, and nothing scrolls or resizes.
export const Moved = meta.story({
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'pe');
    const { popover } = await openedList();
    await expect(popover).toHaveAttribute('data-placement', 'top');
    canvas.getByTestId('page').style.paddingBottom = '60vh';
    await waitFor(() =>
      expect(popover).toHaveAttribute('data-placement', 'bottom'),
    );
  },
});

// Placed while its field was off the page, the list would be on the wrong side
// as the two come back.
export const ScrolledAway = meta.story({
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'pe');
    const { popover } = await openedList();
    await expect(popover).toHaveAttribute('data-placement', 'top');
    scrollTo(0, innerHeight / 4);
    await wait(50);
    scrollTo(0, innerHeight);
    await waitFor(() => expect(popover).not.toBeVisible());
    await wait(300);
    await expect(popover).toHaveAttribute('data-placement', 'top');
    scrollTo(0, 0);
    await waitFor(() => expect(popover).toBeVisible());
  },
});
