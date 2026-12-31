import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  NavigationTree,
  NavigationTreeItem,
  type NavigationTreeItemProps,
  type NavigationTreeProps,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { useState } from 'react';
import { Collection } from 'react-aria-components';

export type Place = {
  count?: number;
  description?: string;
  href?: string;
  id: string;
  items?: Place[];
  label: string;
};

export const archives: Place[] = [
  {
    count: 3,
    href: '#/tennessee',
    id: 'tennessee',
    items: [
      {
        href: '#/tennessee/marriages',
        id: 'marriages',
        items: [
          {
            href: '#/tennessee/marriages/davidson',
            id: 'davidson',
            label: 'Davidson County',
          },
          {
            href: '#/tennessee/marriages/shelby',
            id: 'shelby',
            label: 'Shelby County',
          },
        ],
        label: 'Marriage records',
      },
      {
        description: '1840 to 1910',
        href: '#/tennessee/census',
        id: 'census',
        label: 'Census',
      },
    ],
    label: 'Tennessee State Library',
  },
  {
    id: 'family',
    items: [
      { count: 12, href: '#/family/letters', id: 'letters', label: 'Letters' },
      { href: '#/family/photos', id: 'photos', label: 'Photographs' },
    ],
    label: 'Family papers',
  },
  { href: '#/parish', id: 'parish', label: 'Parish registers' },
];

export function Archives(
  props: Partial<Omit<NavigationTreeProps<Place>, 'aria-labelledby'>>,
) {
  return (
    <NavigationTree
      aria-label="Archives"
      className="max-w-72"
      defaultExpandedKeys={['tennessee', 'marriages']}
      items={archives}
      selectedRoute="#/tennessee/marriages/davidson"
      {...props}
    >
      {(place) => <PlaceItem place={place} />}
    </NavigationTree>
  );
}

// A folder whose first load fails, and whose second one succeeds.
export function LoadsOnOpen({
  hasLetters = true,
  onLoad,
}: {
  hasLetters?: boolean;
  onLoad?: () => void;
}) {
  const { letters, load, loadingState } = useLetters(hasLetters, onLoad);
  return (
    <NavigationTree
      aria-label="Papers"
      className="max-w-72"
      onExpandedChange={(keys) => {
        if (!letters && loadingState === 'idle' && keys.has('letters')) load();
      }}
    >
      <NavigationTreeItem
        hasChildItems
        href="#/letters"
        id="letters"
        isEmpty={letters?.length === 0}
        label="Letters"
        loadingState={loadingState}
        onRetry={load}
      >
        {letters?.map((letter) => (
          <PlaceItem key={letter.id} place={letter} />
        ))}
      </NavigationTreeItem>
      <NavigationTreeItem href="#/photos" id="photos" label="Photographs" />
    </NavigationTree>
  );
}

export function PlaceItem({
  place: { count, description, href, id, items, label },
}: {
  place: Place;
}) {
  const link = href === undefined ? {} : { href };
  return (
    <NavigationTreeItem
      {...link}
      count={count}
      description={description}
      id={id}
      label={label}
    >
      {items ? (
        <Collection items={items}>
          {(place) => <PlaceItem place={place} />}
        </Collection>
      ) : null}
    </NavigationTreeItem>
  );
}

export function PlaceMenu({ label }: { label: string }) {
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

function useLetters(hasLetters: boolean, onLoad?: () => void) {
  const [loadingState, setLoadingState] =
    useState<NonNullable<NavigationTreeItemProps['loadingState']>>('idle');
  const [letters, setLetters] = useState<null | Place[]>(null);
  const [tries, setTries] = useState(0);
  const load = () => {
    onLoad?.();
    setLoadingState('loading');
    setTries((count) => count + 1);
    setTimeout(() => {
      if (tries === 0) {
        setLoadingState('error');
        return;
      }
      setLoadingState('idle');
      setLetters(
        hasLetters
          ? [
              { href: '#/anna', id: 'anna', label: 'Letter to Anna' },
              { href: '#/ruth', id: 'ruth', label: 'Letter to Ruth' },
            ]
          : [],
      );
    }, 200);
  };
  return { letters, load, loadingState };
}
