import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';
import { Collection, RouterProvider } from 'react-aria-components';

type Place = { count?: number; id: string; items?: Place[]; label: string };

const places: Place[] = [
  {
    id: 'tennessee',
    items: [
      {
        id: 'marriages',
        items: [
          { count: 214, id: 'davidson', label: 'Davidson County' },
          { count: 168, id: 'shelby', label: 'Shelby County' },
        ],
        label: 'Marriage records',
      },
      { count: 96, id: 'census', label: 'Census' },
    ],
    label: 'Tennessee State Library',
  },
  {
    id: 'family',
    items: [
      { count: 12, id: 'letters', label: 'Letters' },
      { count: 40, id: 'photos', label: 'Photographs' },
    ],
    label: 'Family papers',
  },
];

export function NavigationTreeDemo() {
  const [route, setRoute] = useState('#davidson');
  return (
    // Your router's provider goes at the root of your app.
    <RouterProvider navigate={setRoute}>
      <NavigationTree
        aria-label="Archives"
        className="not-prose max-w-72"
        defaultExpandedKeys={['tennessee', 'marriages']}
        items={places}
        selectedRoute={route}
      >
        {(place) => <PlaceItem {...place} />}
      </NavigationTree>
    </RouterProvider>
  );
}

function PlaceItem({ count, id, items, label }: Place) {
  return (
    <NavigationTreeItem count={count} href={`#${id}`} id={id} label={label}>
      {items && (
        <Collection items={items}>
          {(place) => <PlaceItem {...place} />}
        </Collection>
      )}
    </NavigationTreeItem>
  );
}
