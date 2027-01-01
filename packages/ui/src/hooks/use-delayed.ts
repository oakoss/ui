import { useEffect, useState } from 'react';

// Turns true after 500ms, so a fast response doesn't flash a spinner.
export function useDelayed(isActive: boolean) {
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    const timer = isActive
      ? setTimeout(() => {
          setHasWaited(true);
        }, 500)
      : undefined;
    return () => {
      clearTimeout(timer);
      setHasWaited(false);
    };
  }, [isActive]);
  return isActive && hasWaited;
}
