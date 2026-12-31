import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { useState } from 'react';
import { Collection, type Key } from 'react-aria-components';

type Folder = { count?: number; id: string; items?: Folder[]; label: string };

const folders: Folder[] = [
  {
    id: 'family',
    items: [
      { count: 12, id: 'letters', label: 'Letters' },
      { count: 40, id: 'photos', label: 'Photographs' },
    ],
    label: 'Family papers',
  },
  {
    id: 'county',
    items: [
      { count: 214, id: 'marriages', label: 'Marriage records' },
      { count: 96, id: 'census', label: 'Census' },
    ],
    label: 'County records',
  },
  { count: 8, id: 'maps', label: 'Maps' },
];

export function TreeDemo() {
  const [selected, setSelected] = useState(() => new Set<Key>(['photos']));
  return (
    <Tree
      aria-label="Collections"
      className="not-prose max-w-72"
      items={folders}
      onSelectionChange={setSelected}
      selectedKeys={selected}
      selectionMode="single"
    >
      {(folder) => <FolderItem {...folder} />}
    </Tree>
  );
}

function FolderItem({ count, id, items, label }: Folder) {
  return (
    <TreeItem count={count} id={id} label={label}>
      {items && (
        <Collection items={items}>
          {(folder) => <FolderItem {...folder} />}
        </Collection>
      )}
    </TreeItem>
  );
}
