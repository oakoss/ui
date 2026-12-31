import type { Key } from 'react-aria-components';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';

const folders = [
  { id: 'births', label: 'Births', years: [1840, 1841] },
  { id: 'deaths', label: 'Deaths', years: [1852, 1853] },
];

export function NavigationTreeExpandAll() {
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
      <NavigationTree
        aria-label="Registers"
        expandedKeys={expandedKeys}
        onExpandedChange={setExpandedKeys}
      >
        {folders.map(({ id, label, years }) => (
          <NavigationTreeItem id={id} key={id} label={label}>
            {years.map((year) => (
              <NavigationTreeItem
                href={`#${id}-${String(year)}`}
                id={`${id}-${String(year)}`}
                key={year}
                label={String(year)}
              />
            ))}
          </NavigationTreeItem>
        ))}
      </NavigationTree>
    </div>
  );
}
