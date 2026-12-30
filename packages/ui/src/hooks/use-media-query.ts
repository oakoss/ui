import { useCallback, useSyncExternalStore } from 'react';

// Read during render, so a client's first render is right; a server renders
// false, and hydration switches to the browser's answer without a mismatch.
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}
