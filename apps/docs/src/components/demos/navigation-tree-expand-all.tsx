import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';
import { type Key, RouterProvider } from 'react-aria-components';

const folders = [
  { id: 'births', label: 'Births', years: [1840, 1841] },
  { id: 'deaths', label: 'Deaths', years: [1852, 1853] },
];

export function NavigationTreeExpandAll() {
  const [route, setRoute] = useState<string>();
  const [expandedKeys, setExpandedKeys] = useState<Set<Key>>(() => new Set());
  return (
    <div className="not-prose flex w-full max-w-72 flex-col gap-3">
      <div className="flex gap-2">
        <Button
          intent="neutral"
          onPress={() => {
            setExpandedKeys(new Set(folders.map(({ id }) => id)));
          }}
          size="sm"
          variant="outline"
        >
          Expand all
        </Button>
        <Button
          intent="neutral"
          onPress={() => {
            setExpandedKeys(new Set());
          }}
          size="sm"
          variant="outline"
        >
          Collapse all
        </Button>
      </div>
      <RouterProvider navigate={setRoute}>
        <NavigationTree
          aria-label="Registers"
          expandedKeys={expandedKeys}
          onExpandedChange={setExpandedKeys}
          selectedRoute={route}
        >
          {folders.map(({ id, label, years }) => (
            <NavigationTreeItem id={id} key={id} label={label}>
              {years.map((year) => (
                <Year folder={id} key={year} year={year} />
              ))}
            </NavigationTreeItem>
          ))}
        </NavigationTree>
      </RouterProvider>
    </div>
  );
}

function Year({ folder, year }: { folder: string; year: number }) {
  const id = `${folder}-${String(year)}`;
  return <NavigationTreeItem href={`#${id}`} id={id} label={year} />;
}
