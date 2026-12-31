import type { Key } from 'react-aria-components';

import {
  createContext,
  type RefObject,
  use,
  useEffect,
  useMemo,
  useRef,
} from 'react';

import {
  type Collection,
  parentKeys,
  scrollToRow,
  type TreeState,
} from '#/hooks/use-tree-focus';

type RoutePath = {
  parents: ReadonlySet<Key>;
  route: null | string | undefined;
};

type Visit = {
  // Asked for its parents to open, which an app can refuse.
  hasOpened: boolean;
  isShown: boolean;
  route: null | string | undefined;
};

// React Aria's own `selectedRoute` renders every item again when it changes,
// drawn or not, which a long list feels. Only the drawn rows read this.
export const RouteContext = createContext<RoutePath>({
  parents: new Set(),
  route: undefined,
});

export function useRoutePath(
  { collection }: TreeState,
  route: null | string | undefined,
): RoutePath {
  return useMemo(() => {
    const key = routeKey(collection, route);
    const parents = key === undefined ? [] : parentKeys(collection, key);
    return { parents: new Set(parents), route };
  }, [collection, route]);
}

export function useRowRoute(id: Key | undefined, href: string | undefined) {
  const { parents, route } = use(RouteContext);
  return {
    isCurrent: isLink(href) && href === route,
    isCurrentAncestor: id !== undefined && parents.has(id),
  };
}

// The current page's row is shown once for each visit, but someone in the tree
// keeps their place.
export function useShownRoute(
  state: TreeState,
  route: null | string | undefined,
  treeRef: RefObject<HTMLElement | null>,
) {
  const visitRef = useRef<Visit>({ hasOpened: false, isShown: false, route });
  useEffect(() => {
    if (visitRef.current.route !== route) {
      visitRef.current = { hasOpened: false, isShown: false, route };
    }
    const shown = showRoute(state, visitRef.current);
    if (shown !== null) scrollToRow(treeRef.current, state, shown);
  }, [route, state, treeRef]);
}

function hrefOf(collection: Collection, key: Key): unknown {
  const props: unknown = collection.getItem(key)?.props;
  return typeof props === 'object' && props !== null && 'href' in props
    ? props.href
    : undefined;
}

// An empty route or `href` is nobody's page.
function isLink(href: null | string | undefined): href is string {
  return href !== undefined && href !== null && href !== '';
}

function routeKey(
  collection: Collection,
  route: null | string | undefined,
): Key | undefined {
  if (!isLink(route)) return undefined;
  return [...collection.getKeys()].find(
    (each) => hrefOf(collection, each) === route,
  );
}

// Opens the way to the current page and makes its row the one Tab reaches. A
// parent the user closes later stays closed, and the row can load after the
// route changes. Returns the row once it's there to scroll to.
function showRoute(state: TreeState, visit: Visit): Key | null {
  const { collection, expandedKeys, selectionManager } = state;
  if (visit.isShown) return null;
  const key = routeKey(collection, visit.route);
  if (key === undefined) return null;
  const isInUse =
    selectionManager.isFocused && selectionManager.focusedKey !== null;
  const parents = parentKeys(collection, key);
  const closed = parents.findLast((each) => !expandedKeys.has(each));
  if (closed !== undefined) {
    if (visit.hasOpened) return null;
    visit.hasOpened = true;
    // Where Tab goes if the app refuses.
    if (!isInUse) selectionManager.setFocusedKey(closed);
    state.setExpandedKeys(new Set([...expandedKeys, ...parents]));
    return null;
  }
  visit.isShown = true;
  if (isInUse) return null;
  selectionManager.setFocusedKey(key);
  return key;
}
