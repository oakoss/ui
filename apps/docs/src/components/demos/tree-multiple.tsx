import type { Key } from 'react-aria-components';

import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { useState } from 'react';

export function TreeMultiple() {
  const [selected, setSelected] = useState(() => new Set<Key>(['letters']));
  return (
    <div className="not-prose flex w-full max-w-72 flex-col gap-3">
      <Tree
        aria-label="What to export"
        defaultExpandedKeys={['county']}
        onSelectionChange={setSelected}
        selectedKeys={selected}
        selectionMode="multiple"
      >
        <TreeItem id="family" label="Family papers">
          <TreeItem id="letters" label="Letters" />
          <TreeItem id="photos" label="Photographs" />
        </TreeItem>
        <TreeItem
          description="Choose from what’s inside"
          id="county"
          isSelectable={false}
          label="County records"
        >
          <TreeItem id="marriages" label="Marriage records" />
          <TreeItem id="census" label="Census" />
          <TreeItem id="sealed" isSelectable={false} label="Sealed records" />
        </TreeItem>
      </Tree>
      <p className="text-sm text-muted-foreground">
        {`${String(selected.size)} selected`}
      </p>
    </div>
  );
}
