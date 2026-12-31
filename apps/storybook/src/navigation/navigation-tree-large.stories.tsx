import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { NavigationTree } from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';
import {
  Collection,
  ListLayout,
  RouterProvider,
  Virtualizer,
} from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { nextFrame, wait } from '#/helpers/announcer';

import preview from '../../.storybook/preview';
import { PlaceItem } from './navigation-tree-demo';

const meta = preview.meta({
  component: NavigationTree,
  title: 'Navigation/Navigation tree large',
});

const row = (name: string) => screen.getByRole('row', { name });
const link = (name: string) => screen.getByRole('link', { name });

async function press(keys: string, focused: string) {
  await userEvent.keyboard(keys);
  await waitFor(() => expect(link(focused)).toHaveFocus());
}

const many = Array.from({ length: 100 }, (_, box) => ({
  href: `#/${String(box)}`,
  id: `box-${String(box)}`,
  items: Array.from({ length: 99 }, (__, page) => ({
    href: `#/${String(box)}/${String(page)}`,
    id: `page-${String(box)}-${String(page)}`,
    // Some wrap, more of them in later boxes, so no estimate is exact.
    label:
      page % 4 === 3 || (box > 50 && page > 60 && page < 90)
        ? `Box ${String(box)}, page ${String(page)}, signed by both witnesses, the clerk and the minister of the parish`
        : `Box ${String(box)}, page ${String(page)}`,
  })),
  label: `Box ${String(box)} of the marriage records of Davidson County`,
}));

async function isInView(name: string) {
  await waitFor(
    async () => {
      const box = screen.getByRole('treegrid').getBoundingClientRect();
      const { bottom, top } = row(name).getBoundingClientRect();
      await expect(top).toBeGreaterThanOrEqual(box.top);
      await expect(bottom).toBeLessThanOrEqual(box.bottom);
    },
    { timeout: 3000 },
  );
}

const farRoutes = [
  ['#/99/98', 'Box 99, page 98'],
  ['#/3/2', 'Box 3, page 2'],
  ['#/99/49', 'Box 99, page 49'],
  ['#/70/2', 'Box 70, page 2'],
  ['#/98/98', 'Box 98, page 98'],
  ['#/80/30', 'Box 80, page 30'],
  ['#/0/98', 'Box 0, page 98'],
] as const;

function FarRoutes() {
  const [route, setRoute] = useState<null | string>(null);
  return (
    <div className="flex flex-col gap-4">
      <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowSize: 32 }}>
        <NavigationTree
          aria-label="Boxes"
          className="block h-96 max-w-72 overflow-y-auto scroll-smooth"
          items={many}
          selectedRoute={route}
        >
          {(place) => <PlaceItem place={place} />}
        </NavigationTree>
      </Virtualizer>
      {farRoutes.map(([to, name]) => (
        <Button
          key={to}
          onPress={() => {
            setRoute(to);
          }}
        >
          {`Go to ${name}`}
        </Button>
      ))}
    </div>
  );
}

// Far from each other, in closed boxes and open ones, and at once even where
// an app scrolls smoothly.
export const FarRoutesInView = meta.story({
  play: async () => {
    for (const [, name] of farRoutes) {
      await userEvent.click(
        screen.getByRole('button', { name: `Go to ${name}` }),
      );
      await isInView(name);
      await wait(300);
      await isInView(name);
    }
  },
  render: () => <FarRoutes />,
});

// The way to a far page takes a few steps, and ends if someone scrolls.
export const ScrollingStopsTheWay = meta.story({
  play: async () => {
    const tree = screen.getByRole('treegrid');
    const taken = new Promise<number>((resolve) => {
      tree.addEventListener(
        'scroll',
        () => {
          tree.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
          resolve(tree.scrollTop);
        },
        { once: true },
      );
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Go to Box 99, page 98' }),
    );
    const top = await taken;
    await wait(300);
    await expect(tree.scrollTop).toBe(top);
  },
  render: () => <FarRoutes />,
});

// 10,000 rows, of which only those in view are in the page.
export const LargeList = meta.story({
  play: async () => {
    await isInView('Box 50, page 5');
    await expect(screen.getAllByRole('row').length).toBeLessThan(100);
    await userEvent.tab();
    await waitFor(() => expect(link('Box 50, page 5')).toHaveFocus());
    await press('{ArrowDown}', 'Box 50, page 6');
    await press('{Home}', many[0]?.label ?? '');
  },
  render: () => (
    <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowSize: 32 }}>
      <NavigationTree
        aria-label="Boxes"
        className="block h-96 max-w-72 overflow-y-auto"
        defaultExpandedKeys={many.map(({ id }) => id)}
        selectedRoute="#/50/5"
      >
        <Collection items={many}>
          {(place) => <PlaceItem place={place} />}
        </Collection>
      </NavigationTree>
    </Virtualizer>
  ),
});

const latest: { rows: object[] } = { rows: [] };

class WatchedLayout extends ListLayout<object> {
  override update(...args: Parameters<ListLayout<object>['update']>) {
    super.update(...args);
    if (this.virtualizer) latest.rows = [...this.virtualizer.collection];
  }
}

function LargeRouted() {
  const [route, setRoute] = useState('#/0/0');
  return (
    <RouterProvider navigate={setRoute}>
      <Virtualizer
        layout={WatchedLayout}
        layoutOptions={{ estimatedRowSize: 32 }}
      >
        <NavigationTree
          aria-label="Boxes"
          className="block h-96 max-w-72 overflow-y-auto"
          defaultExpandedKeys={many.map(({ id }) => id)}
          items={many}
          selectedRoute={route}
        >
          {(place) => <PlaceItem place={place} />}
        </NavigationTree>
      </Virtualizer>
    </RouterProvider>
  );
}

// React Aria's own `selectedRoute` made all 10,000 rows again for each page,
// which a phone's taps waited for.
export const RouteKeepsRows = meta.story({
  play: async () => {
    await expect(link('Box 0, page 0')).toHaveAttribute('aria-current', 'page');
    await nextFrame();
    const before = new Set(latest.rows);
    await userEvent.click(link('Box 0, page 1'));
    await waitFor(() =>
      expect(link('Box 0, page 1')).toHaveAttribute('aria-current', 'page'),
    );
    await expect(row('Box 0, page 1')).toHaveAttribute('data-current', 'true');
    await expect(link('Box 0, page 0')).not.toHaveAttribute('aria-current');
    await nextFrame();
    await expect(before.size).toBeGreaterThan(9000);
    const made = latest.rows.filter((each) => !before.has(each));
    await expect(made.length).toBeLessThan(5);
  },
  render: () => <LargeRouted />,
});
