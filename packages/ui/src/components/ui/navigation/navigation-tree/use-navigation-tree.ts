import type { Key, NavigationTreeRenderProps } from 'react-aria-components';

import {
  createContext,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

export type TreeState = NavigationTreeRenderProps['state'];

type Collection = TreeState['collection'];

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

const rowKeys = new Set([
  ' ',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'Enter',
  'Tab',
]);

// React Aria's own `selectedRoute` renders every item again when it changes,
// drawn or not, which a long list feels. Only the drawn rows read this.
export const RouteContext = createContext<RoutePath>({
  parents: new Set(),
  route: undefined,
});

// Moves from an open item to the first one inside it, as the WAI-ARIA tree
// pattern does and React Aria doesn't.
export function didEnterItem(
  { collection, expandedKeys, selectionManager }: TreeState,
  event: ReactKeyboardEvent<HTMLElement>,
): boolean {
  const key = selectionManager.focusedKey;
  if (
    key === null ||
    hasModifier(event) ||
    !expandedKeys.has(key) ||
    !isInside(event) ||
    isInEnd(event.target)
  ) {
    return false;
  }
  const first = childKeys(collection, key).find(
    (each) => !selectionManager.isDisabled(each),
  );
  if (first === undefined) return false;
  event.preventDefault();
  event.stopPropagation();
  selectionManager.setFocusedKey(first);
  return true;
}

// React Aria stops every other key pressed on a link, so Home, End and typing
// to jump did nothing, and neither Escape nor an app's own shortcuts got past
// the tree. They go on from the tree instead. A control's own keys stay with
// it, but Escape.
export function sendOnKeys(event: ReactKeyboardEvent<HTMLElement>) {
  const { currentTarget, key, nativeEvent, target } = event;
  if (!isInside(event)) return;
  if (isInEnd(target) ? key !== 'Escape' : rowKeys.has(key)) return;
  const tree = currentTarget.closest('[role=treegrid]');
  if (!tree || event.isDefaultPrevented()) return;
  event.stopPropagation();
  const copy = new KeyboardEvent(nativeEvent.type, nativeEvent);
  if (!tree.dispatchEvent(copy)) event.preventDefault();
}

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

// Focus in a row that's removed goes to the row now in its place, such as the
// first one a retry loaded, else the one before it, else its parent. Focus in
// a menu opened from the row counts as in it.
//
// The current page's row is shown once for each visit, but someone in the tree
// keeps their place. Returns the tree's own handlers.
export function useTreeFocus(
  state: TreeState,
  route: null | string | undefined,
  treeRef: RefObject<HTMLElement | null>,
) {
  const { collection, selectionManager } = state;
  const { focusedKey } = selectionManager;
  const focusRef = useRef<EventTarget | null>(null);
  const placeRef = useRef({ collection, key: focusedKey });
  const visitRef = useRef<Visit>({ hasOpened: false, isShown: false, route });
  // Before the next key press or click, which would find focus nowhere.
  useLayoutEffect(() => {
    const { collection: before, key } = placeRef.current;
    placeRef.current = { collection, key: focusedKey };
    if (key === null || collection.getItem(key)) return;
    const next = nearestKey(before, collection, key, (each) =>
      selectionManager.isDisabled(each),
    );
    if (next === undefined) return;
    placeRef.current.key = next;
    selectionManager.setFocused(isFocusLost(focusRef.current));
    selectionManager.setFocusedKey(next);
  }, [collection, focusedKey, selectionManager]);
  useEffect(() => {
    if (visitRef.current.route !== route) {
      visitRef.current = { hasOpened: false, isShown: false, route };
    }
    const shown = showRoute(state, visitRef.current);
    if (shown !== null) scrollToRow(treeRef.current, state, shown);
  }, [route, state, treeRef]);
  return {
    onBlurCapture: () => {
      focusRef.current = null;
    },
    onFocusCapture: ({ target }: FocusEvent) => {
      focusRef.current = target;
    },
  };
}

function childKeys(
  collection: Collection,
  parent: Key | null | undefined,
): Key[] {
  const nodes =
    parent === null || parent === undefined
      ? [...collection].filter((node) => node.level === 0)
      : [...(collection.getChildren?.(parent) ?? [])];
  return nodes.filter((node) => node.type === 'item').map((node) => node.key);
}

function hasModifier({
  altKey,
  ctrlKey,
  metaKey,
}: ReactKeyboardEvent<HTMLElement>) {
  return altKey || ctrlKey || metaKey;
}

function hrefOf(collection: Collection, key: Key): unknown {
  const props: unknown = collection.getItem(key)?.props;
  return typeof props === 'object' && props !== null && 'href' in props
    ? props.href
    : undefined;
}

// A control that removes itself loses focus with no blur, so this asks where
// focus is now: with the row that's gone, or somewhere of the user's own.
function isFocusLost(focused: EventTarget | null) {
  const active = document.activeElement;
  return focused !== null && (active === document.body || active === focused);
}

function isInEnd(target: EventTarget) {
  return (
    target instanceof Element &&
    target.closest('[data-slot=navigation-tree-end]') !== null
  );
}

// A menu or popover opened from a row sends its events here through React.
function isInside({ currentTarget, target }: ReactKeyboardEvent<HTMLElement>) {
  return target instanceof Node && currentTarget.contains(target);
}

// An empty route or `href` is nobody's page.
function isLink(href: null | string | undefined): href is string {
  return href !== undefined && href !== null && href !== '';
}

function nearestKey(
  before: Collection,
  now: Collection,
  key: Key,
  isDisabled: (key: Key) => boolean,
): Key | undefined {
  let gone = key;
  let parent = before.getItem(gone)?.parentKey;
  while (parent !== null && parent !== undefined && !now.getItem(parent)) {
    gone = parent;
    parent = before.getItem(gone)?.parentKey;
  }
  const siblings = childKeys(now, parent);
  const index = childKeys(before, parent).indexOf(gone);
  const isEnabled = (each: Key) => !isDisabled(each);
  return (
    siblings.slice(index).find((each) => isEnabled(each)) ??
    siblings.slice(0, index).findLast((each) => isEnabled(each)) ??
    parent ??
    undefined
  );
}

function parentKeys(collection: Collection, key: Key): Key[] {
  const parents: Key[] = [];
  let parent = collection.getItem(key)?.parentKey;
  while (parent !== null && parent !== undefined) {
    parents.push(parent);
    parent = collection.getItem(parent)?.parentKey;
  }
  return parents;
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

// Only the tree scrolls, never the page. A long list draws rows only near what
// it shows and places them over several frames, so this works toward the row
// from the nearest one drawn until it's in view.
function scrollToRow(
  tree: HTMLElement | null,
  { collection }: TreeState,
  key: Key,
) {
  const places = new Map(
    Array.from(collection, (node, index) => [String(node.key), index]),
  );
  const goal = places.get(String(key)) ?? 0;
  const step = (frames: number) => {
    if (!tree || tree.scrollHeight <= tree.clientHeight) return;
    const view = tree.getBoundingClientRect();
    const [nearest] = [...tree.querySelectorAll<HTMLElement>('[data-key]')]
      .map((row) => ({
        gap: goal - (places.get(row.dataset.key ?? '') ?? Infinity),
        row,
      }))
      .toSorted((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
    if (!nearest) return;
    const box = nearest.row.getBoundingClientRect();
    if (nearest.gap === 0 && box.top >= view.top && box.bottom <= view.bottom) {
      return;
    }
    const rows = nearest.gap * (tree.scrollHeight / places.size);
    const margin = (tree.clientHeight - box.height) / 2;
    tree.scrollBy({
      behavior: 'instant',
      top: box.top - view.top + rows - margin,
    });
    if (frames > 0) {
      requestAnimationFrame(() => {
        step(frames - 1);
      });
    }
  };
  requestAnimationFrame(() => {
    step(10);
  });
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
