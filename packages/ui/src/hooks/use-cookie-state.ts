import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

// A cookie's value, or null when key is undefined. It's read during render,
// so a client's first render has it; a server renders null, and hydration
// then switches to the cookie without a mismatch.
export function useCookie(key: string | undefined) {
  return useSyncExternalStore(
    subscribeNever,
    () => (key === undefined ? null : readCookie(key)),
    () => null,
  );
}

// A boolean kept in a cookie, or only in memory when key is false. After a
// change the state follows its own value.
export function useCookieState(key: false | string, isDefault: boolean) {
  const [local, setLocal] = useState<boolean | null>(null);
  const raw = useCookie(key === false ? undefined : key);
  const stored = raw === 'true' ? true : raw === 'false' ? false : null;
  const setValue = useCallback(
    (isNext: boolean) => {
      setLocal(isNext);
      if (key !== false) void writeCookie(key, String(isNext));
    },
    [key],
  );
  return useMemo(
    () => ({ setValue, value: local ?? stored ?? isDefault }),
    [isDefault, local, setValue, stored],
  );
}

// Writes go through the Cookie Store API, which only secure pages have;
// without it, or if the write fails, the value lasts until the page reloads.
export async function writeCookie(key: string, value: string) {
  if (!('cookieStore' in globalThis)) return;
  try {
    await cookieStore.set({
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
      name: encodeURIComponent(key),
      path: '/',
      sameSite: 'lax',
      value: encodeURIComponent(value),
    });
  } catch {
    // A blocked write keeps the value for this page only.
  }
}

// A sandboxed or opaque origin throws on reading cookies, a server has none,
// and a malformed value can't be decoded; all read as absent.
function readCookie(key: string) {
  try {
    const prefix = `${encodeURIComponent(key)}=`;
    const entry = document.cookie
      .split('; ')
      .find((part) => part.startsWith(prefix));
    return entry === undefined
      ? null
      : decodeURIComponent(entry.slice(prefix.length));
  } catch {
    return null;
  }
}

// The cookie changes only through its owner, which re-renders itself.
function subscribeNever() {
  return () => {
    // Nothing to unsubscribe.
  };
}
