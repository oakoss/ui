import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';

type Letter = { id: string; label: string };

type LoadingState = 'error' | 'idle' | 'loading';

// Stands in for your server, which fails the first request.
const server = { isOffline: true };
export function NavigationTreeLoading() {
  const [route, setRoute] = useState<string>();
  const [letters, setLetters] = useState<Letter[]>();
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const load = async () => {
    setLoadingState('loading');
    try {
      setLetters(await fetchLetters());
      setLoadingState('idle');
    } catch {
      setLoadingState('error');
    }
  };
  return (
    <RouterProvider navigate={setRoute}>
      <NavigationTree
        aria-label="Papers"
        className="not-prose max-w-72"
        onExpandedChange={(keys) => {
          if (!letters && loadingState === 'idle' && keys.has('letters')) {
            void load();
          }
        }}
        selectedRoute={route}
      >
        <NavigationTreeItem
          hasChildItems
          id="letters"
          isEmpty={letters?.length === 0}
          label="Letters"
          loadingState={loadingState}
          onRetry={() => {
            void load();
          }}
        >
          {letters?.map(({ id, label }) => (
            <NavigationTreeItem
              href={`#${id}`}
              id={id}
              key={id}
              label={label}
            />
          ))}
        </NavigationTreeItem>
        <NavigationTreeItem href="#photos" id="photos" label="Photographs" />
      </NavigationTree>
    </RouterProvider>
  );
}

async function fetchLetters(): Promise<Letter[]> {
  await new Promise((resolve) => {
    setTimeout(resolve, 1000);
  });
  if (server.isOffline) {
    server.isOffline = false;
    throw new Error('Offline');
  }
  return [
    { id: 'anna', label: 'Letter to Anna' },
    { id: 'ruth', label: 'Letter to Ruth' },
  ];
}
