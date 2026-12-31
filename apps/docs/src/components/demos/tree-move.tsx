import type { Key } from 'react-aria-components';

import { Tree, TreeItem } from '@oakoss/ui/components/ui/data/tree/tree';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import { useState } from 'react';

type Collection = { id: string; label: string };

type LoadingState = 'error' | 'idle' | 'loading';

type SharedFolder = {
  load: () => void;
  loadingState: LoadingState;
  shared: Collection[] | undefined;
};

const names = new Map<Key, string>([
  ['anna', 'Anna’s papers'],
  ['family', 'Family papers'],
  ['letters', 'Letters'],
  ['photos', 'Photographs'],
  ['ruth', 'Ruth’s papers'],
]);

// Stands in for your server, which fails the first request.
const server = { isOffline: true };

export function TreeMove() {
  const [place, setPlace] = useState<Key>('letters');
  const folder = useShared();
  return (
    <div className="not-prose flex flex-wrap items-center gap-3">
      <p className="text-sm">{`Marriage license, 1902 is in ${names.get(place) ?? ''}.`}</p>
      <DialogTrigger>
        <Button variant="outline">Move</Button>
        <Dialog>
          <MoveForm folder={folder} onMove={setPlace} place={place} />
        </Dialog>
      </DialogTrigger>
    </div>
  );
}

function CollectionTree({
  folder: { load, loadingState, shared },
  onChange,
  selected,
}: {
  folder: SharedFolder;
  onChange: (keys: Set<Key>) => void;
  selected: Set<Key>;
}) {
  return (
    <Tree
      aria-label="Collections"
      className="max-h-72 overflow-y-auto p-1"
      disallowEmptySelection
      onExpandedChange={(keys) => {
        if (!shared && loadingState === 'idle' && keys.has('shared')) load();
      }}
      onSelectionChange={onChange}
      selectedKeys={selected}
      selectionMode="single"
      showCheckmark
    >
      <TreeItem id="family" label="Family papers">
        <TreeItem id="letters" label="Letters" />
        <TreeItem id="photos" label="Photographs" />
      </TreeItem>
      <TreeItem
        hasChildItems
        id="shared"
        isEmpty={shared?.length === 0}
        isSelectable={false}
        label="Shared with you"
        loadingState={loadingState}
        onRetry={load}
      >
        {shared?.map(({ id, label }) => (
          <TreeItem id={id} key={id} label={label} />
        ))}
      </TreeItem>
    </Tree>
  );
}

async function fetchShared(): Promise<Collection[]> {
  await new Promise((resolve) => {
    setTimeout(resolve, 1000);
  });
  if (server.isOffline) {
    server.isOffline = false;
    throw new Error('Offline');
  }
  return [
    { id: 'anna', label: 'Anna’s papers' },
    { id: 'ruth', label: 'Ruth’s papers' },
  ];
}

// Inside the dialog, so each time it opens the choice starts over.
function MoveForm({
  folder,
  onMove,
  place,
}: {
  folder: SharedFolder;
  onMove: (place: Key) => void;
  place: Key;
}) {
  const [selected, setSelected] = useState(() => new Set([place]));
  const [next] = selected;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Move to a collection</DialogTitle>
        <DialogDescription>Marriage license, 1902</DialogDescription>
      </DialogHeader>
      <CollectionTree
        folder={folder}
        onChange={setSelected}
        selected={selected}
      />
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <DialogClose
          intent="primary"
          isDisabled={next === place}
          onPress={() => {
            if (next !== undefined) onMove(next);
          }}
          variant="solid"
        >
          Move
        </DialogClose>
      </DialogFooter>
    </>
  );
}

function useShared(): SharedFolder {
  const [shared, setShared] = useState<Collection[]>();
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const load = async () => {
    setLoadingState('loading');
    try {
      setShared(await fetchShared());
      setLoadingState('idle');
    } catch {
      setLoadingState('error');
    }
  };
  return {
    load: () => {
      void load();
    },
    loadingState,
    shared,
  };
}
