import type { Key, NavigationTreeRenderProps } from 'react-aria-components';

import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useLayoutEffect,
  useRef,
} from 'react';

export type Collection = TreeState['collection'];

export type TreeState = NavigationTreeRenderProps['state'];

const rowKeys = new Set([
  ' ',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'Enter',
  'Tab',
]);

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

// Nearest first.
export function parentKeys(collection: Collection, key: Key): Key[] {
  const parents: Key[] = [];
  let parent = collection.getItem(key)?.parentKey;
  while (parent !== null && parent !== undefined) {
    parents.push(parent);
    parent = collection.getItem(parent)?.parentKey;
  }
  return parents;
}

// Only the tree scrolls, never the page. A long list draws rows only near what
// it shows and places them over several frames, so this works toward the row
// from the nearest one drawn until it's in view, or until someone uses the
// tree themselves.
export function scrollToRow(
  tree: HTMLElement | null,
  { collection }: TreeState,
  key: Key,
) {
  const places = new Map(
    Array.from(collection, (node, index) => [String(node.key), index]),
  );
  const goal = places.get(String(key)) ?? 0;
  const isThere = () => {
    if (!tree || tree.scrollHeight <= tree.clientHeight) return true;
    const view = tree.getBoundingClientRect();
    const [nearest] = [...tree.querySelectorAll<HTMLElement>('[data-key]')]
      .map((row) => ({
        gap: goal - (places.get(row.dataset.key ?? '') ?? Infinity),
        row,
      }))
      .toSorted((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
    if (!nearest) return true;
    const box = nearest.row.getBoundingClientRect();
    if (nearest.gap === 0 && box.top >= view.top && box.bottom <= view.bottom) {
      return true;
    }
    const rows = nearest.gap * (tree.scrollHeight / places.size);
    const margin = (tree.clientHeight - box.height) / 2;
    tree.scrollBy({
      behavior: 'instant',
      top: box.top - view.top + rows - margin,
    });
    return false;
  };
  const taken = new AbortController();
  const { signal } = taken;
  const stop = () => {
    taken.abort();
  };
  for (const type of ['keydown', 'pointerdown', 'wheel']) {
    tree?.addEventListener(type, stop, { passive: true, signal });
  }
  const step = (frames: number) => {
    requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (frames === 0 || isThere()) stop();
      else step(frames - 1);
    });
  };
  step(10);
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

// Focus in a row that's removed goes to the row now in its place, such as the
// first one a retry loaded, else the one before it, else its parent. Focus in
// a menu opened from the row counts as in it. Returns the tree's own handlers.
export function useTreeFocus(state: TreeState) {
  const { collection, selectionManager } = state;
  const { focusedKey } = selectionManager;
  const focusRef = useRef<EventTarget | null>(null);
  const placeRef = useRef({ collection, key: focusedKey });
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

// A control that removes itself loses focus with no blur, so this asks where
// focus is now: with the row that's gone, or somewhere of the user's own.
function isFocusLost(focused: EventTarget | null) {
  const active = document.activeElement;
  return focused !== null && (active === document.body || active === focused);
}

function isInEnd(target: EventTarget) {
  return (
    target instanceof Element &&
    target.closest('[data-slot=tree-row-end]') !== null
  );
}

// A menu or popover opened from a row sends its events here through React.
function isInside({ currentTarget, target }: ReactKeyboardEvent<HTMLElement>) {
  return target instanceof Node && currentTarget.contains(target);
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
