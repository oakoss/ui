import { useEffect } from 'react';

// Marks <html> once a page hydrates. End-to-end tests wait for it: clicks and
// typing before then are lost.
export function useHydratedMark() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = '';
  }, []);
}
