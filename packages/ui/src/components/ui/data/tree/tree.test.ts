import { expect, test } from 'vitest';

import type { TreeItemProps, TreeProps } from './tree';

const name = { 'aria-label': 'Collections' };

const noChange = () => undefined;

// Checked by typecheck: each @ts-expect-error fails the build if its line
// starts compiling.
test('Tree holds no selection of its own, and opens items only where a press can', () => {
  const mode: 'multiple' | 'single' = 'single';
  const selection = { onSelectionChange: noChange, selectedKeys: ['letters'] };
  const valid: TreeProps<object>[] = [
    name,
    { ...name, onAction: noChange },
    { ...name, ...selection, selectionMode: mode },
    { ...name, ...selection, onAction: noChange, selectionMode: 'multiple' },
    // Choosing starts and stops, as in ItemList.
    { ...name, ...selection, selectionMode: 'none' },
  ];
  // @ts-expect-error a tree needs a name
  const unnamed: TreeProps<object> = {};
  // @ts-expect-error the app holds the selection
  const unheld: TreeProps<object> = { ...name, selectionMode: 'single' };
  // @ts-expect-error a press can't both select an item and open it
  const both: TreeProps<object> = {
    ...name,
    ...selection,
    onAction: noChange,
    selectionMode: 'single',
  };
  // Read a letter at a time, it would select nothing.
  const text: TreeProps<object> = {
    ...name,
    onSelectionChange: noChange,
    // @ts-expect-error a set or an array of ids
    selectedKeys: 'letters',
    selectionMode: 'single',
  };
  expect([...valid, unnamed, unheld, both, text]).toHaveLength(9);
});

test('TreeItem requires an id, and takes no href', () => {
  const valid: TreeItemProps = { id: 'letters', label: 'Letters' };
  // @ts-expect-error the selection holds ids
  const unknown: TreeItemProps = { label: 'Letters' };
  const link: TreeItemProps = {
    // @ts-expect-error links are for NavigationTree
    href: '/letters',
    id: 'letters',
    label: 'Letters',
  };
  expect([valid, unknown, link]).toHaveLength(3);
});
