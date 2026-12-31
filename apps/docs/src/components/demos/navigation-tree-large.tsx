import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';
import {
  Collection,
  ListLayout,
  RouterProvider,
  Virtualizer,
} from 'react-aria-components';

const boxes = Array.from({ length: 100 }, (_, box) => ({
  id: `box-${String(box + 1)}`,
  label: `Box ${String(box + 1)}`,
  pages: Array.from({ length: 99 }, (__, page) => ({
    id: `box-${String(box + 1)}-page-${String(page + 1)}`,
    label: `Page ${String(page + 1)}`,
  })),
}));

export function NavigationTreeLarge() {
  const [route, setRoute] = useState('#box-50-page-5');
  return (
    <RouterProvider navigate={setRoute}>
      <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowSize: 32 }}>
        <NavigationTree
          aria-label="Boxes"
          className="not-prose block h-80 max-w-72 overflow-y-auto"
          defaultExpandedKeys={boxes.map(({ id }) => id)}
          items={boxes}
          selectedRoute={route}
        >
          {({ id, label, pages }) => (
            <NavigationTreeItem id={id} label={label}>
              <Collection items={pages}>
                {(page) => (
                  <NavigationTreeItem
                    href={`#${page.id}`}
                    id={page.id}
                    label={page.label}
                  />
                )}
              </Collection>
            </NavigationTreeItem>
          )}
        </NavigationTree>
      </Virtualizer>
    </RouterProvider>
  );
}
