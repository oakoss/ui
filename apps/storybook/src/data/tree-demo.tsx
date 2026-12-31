import * as Icon from '@oakoss/ui/components/icons';
import {
  Tree,
  TreeItem,
  type TreeProps,
} from '@oakoss/ui/components/ui/data/tree/tree';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { useState } from 'react';
import { Collection, type Key } from 'react-aria-components';

export type Folder = {
  count?: number;
  description?: string;
  id: string;
  isDisabled?: boolean;
  isSelectable?: boolean;
  items?: Folder[];
  label: string;
};

export const folders: Folder[] = [
  {
    id: 'family',
    items: [
      {
        count: 12,
        id: 'letters',
        items: [
          { id: 'anna', label: 'Letters to Anna' },
          { id: 'ruth', label: 'Letters to Ruth' },
        ],
        label: 'Letters',
      },
      { count: 48, id: 'photos', label: 'Photographs' },
    ],
    label: 'Family papers',
  },
  {
    description: 'Shared with the county',
    id: 'county',
    isSelectable: false,
    items: [
      { id: 'census', label: 'Census' },
      { id: 'sealed', isSelectable: false, label: 'Sealed records' },
      { id: 'closed', isDisabled: true, label: 'Closed records' },
    ],
    label: 'County records',
  },
  { id: 'maps', label: 'Maps' },
];

type PickerProps = {
  defaultSelected?: readonly Key[];
  hasMenu?: boolean;
  onChange?: (keys: Key[]) => void;
  selectionMode?: 'multiple' | 'single';
} & Pick<
  TreeProps<Folder>,
  | 'className'
  | 'defaultExpandedKeys'
  | 'emptyState'
  | 'items'
  | 'messages'
  | 'showCheckmark'
>;

export function FolderItem({
  folder: { items, ...folder },
  hasMenu = false,
}: {
  folder: Folder;
  hasMenu?: boolean;
}) {
  return (
    <TreeItem
      {...folder}
      end={hasMenu ? <FolderMenu label={folder.label} /> : null}
      media={<Icon.File />}
    >
      {items ? (
        <Collection items={items}>
          {(each) => <FolderItem folder={each} hasMenu={hasMenu} />}
        </Collection>
      ) : null}
    </TreeItem>
  );
}

export function FolderPicker({
  className = 'max-w-72',
  defaultSelected,
  hasMenu = false,
  items = folders,
  onChange,
  selectionMode = 'single',
  ...props
}: PickerProps) {
  const [selected, setSelected] = useState<readonly Key[]>(
    () => defaultSelected ?? [],
  );
  return (
    <Tree
      aria-label="Folders"
      className={className}
      items={items}
      onSelectionChange={(keys) => {
        setSelected([...keys]);
        onChange?.([...keys]);
      }}
      selectedKeys={selected}
      selectionMode={selectionMode}
      {...props}
    >
      {(folder) => <FolderItem folder={folder} hasMenu={hasMenu} />}
    </Tree>
  );
}

function FolderMenu({ label }: { label: string }) {
  return (
    <DropdownMenuTrigger>
      <Button
        aria-label={`Options for ${label}`}
        intent="neutral"
        size="icon-sm"
        variant="ghost"
      >
        <Icon.Ellipsis />
      </Button>
      <DropdownMenu>
        <DropdownMenuItem>Rename</DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}
