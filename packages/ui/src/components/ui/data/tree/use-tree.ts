import type { Key } from 'react-aria-components';

import {
  createContext,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  parentKeys,
  scrollToRow,
  type TreeState,
} from '#/hooks/use-tree-focus';

// Read by the drawn rows alone, so a selection draws no others again.
export const SelectedInsideContext = createContext<ReadonlySet<Key>>(new Set());

// Other rows showing can hide where a Shift range started, or show ones it
// passed over, and React Aria would then select or clear those too.
export function useRowsChange({ collection }: TreeState, onChange: () => void) {
  const rowsRef = useRef<Key[] | null>(null);
  useLayoutEffect(() => {
    const before = rowsRef.current;
    const rows = Array.from(collection, ({ key }) => key);
    rowsRef.current = rows;
    const isSame =
      before?.length === rows.length &&
      rows.every((key, index) => key === before[index]);
    if (!isSame && before) onChange();
  }, [collection, onChange]);
}

export function useSelectedInside({
  collection,
  selectionManager: { selectedKeys },
}: TreeState): ReadonlySet<Key> {
  return useMemo(
    () =>
      new Set([...selectedKeys].flatMap((key) => parentKeys(collection, key))),
    [collection, selectedKeys],
  );
}

// React Aria keeps where a Shift range started on the set it hands over, which
// an app that copies the keys would lose, so that set comes back while it still
// holds the same keys.
export function useSelection({
  onSelectionChange,
  selectedKeys,
  stateRef,
}: {
  onSelectionChange: ((keys: Set<Key>) => void) | undefined;
  selectedKeys: readonly Key[] | ReadonlySet<Key> | undefined;
  stateRef: RefObject<null | TreeState>;
}) {
  const [last, setLast] = useState<null | Set<Key>>(null);
  const keys = useMemo(() => {
    const now = new Set(selectedKeys);
    return last && isSame(last, now) ? last : now;
  }, [last, selectedKeys]);
  const endRange = useCallback(() => {
    setLast(null);
  }, []);
  const onChange = (next: 'all' | Set<Key>) => {
    const state = stateRef.current;
    if (next !== 'all') {
      setLast(next);
      onSelectionChange?.(new Set(next));
    } else if (state) onSelectionChange?.(shownKeys(state));
  };
  return { endRange, keys, onChange };
}

// What's selected at first is shown once it's there: the items above it open,
// and the tree scrolls to the first of it. Someone in the tree keeps their
// place.
export function useShownSelection(
  state: TreeState,
  treeRef: RefObject<HTMLElement | null>,
) {
  const { collection, expandedKeys, selectionManager } = state;
  const waitingRef = useRef<null | Set<Key>>(null);
  const targetRef = useRef<Key | null>(null);
  useEffect(() => {
    const { focusedKey, isFocused, selectedKeys } = selectionManager;
    waitingRef.current ??= new Set(selectedKeys);
    const waiting = waitingRef.current;
    const found = [...waiting].filter((key) => collection.getItem(key));
    for (const key of found) waiting.delete(key);
    if (isFocused && focusedKey !== null) {
      targetRef.current = null;
      return;
    }
    // Someone may have chosen another item before these loaded.
    const shown = found.filter((key) => selectedKeys.has(key));
    targetRef.current ??= shown[0] ?? null;
    const above = shown.flatMap((key) => parentKeys(collection, key));
    if (above.some((key) => !expandedKeys.has(key))) {
      state.setExpandedKeys(new Set([...expandedKeys, ...above]));
      return;
    }
    const target = targetRef.current;
    if (target === null) return;
    targetRef.current = null;
    if (parentKeys(collection, target).every((key) => expandedKeys.has(key))) {
      scrollToRow(treeRef.current, state, target);
    }
  }, [collection, expandedKeys, selectionManager, state, treeRef]);
}

function isSame(some: ReadonlySet<Key>, others: ReadonlySet<Key>) {
  return some.size === others.size && [...some].every((key) => others.has(key));
}

// React Aria says `all` for its select-all key, which would hide that some
// folders are closed or haven't loaded. This is what the user can see, and what
// they had already.
function shownKeys({ collection, selectionManager }: TreeState): Set<Key> {
  const shown = [...collection]
    .filter(
      ({ key, type }) => type === 'item' && selectionManager.canSelectItem(key),
    )
    .map(({ key }) => key);
  return new Set([...selectionManager.selectedKeys, ...shown]);
}
