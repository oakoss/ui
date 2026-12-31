import { createElement } from 'react';
import { expect, test } from 'vitest';

import type {
  NavigationTreeItemProps,
  NavigationTreeProps,
} from './navigation-tree';

// Checked by typecheck: each @ts-expect-error fails the build if its line
// starts compiling.
test('NavigationTree requires a name', () => {
  const named: NavigationTreeProps<object>[] = [
    { 'aria-label': 'Archives' },
    { 'aria-labelledby': 'archives-title' },
  ];
  // @ts-expect-error a tree needs a name
  const unnamed: NavigationTreeProps<object> = {};
  expect([...named, unnamed]).toHaveLength(3);
});

test('NavigationTreeItem requires text for a label that isn’t text, and an href for a link', () => {
  const label = createElement('em', null, 'Letters');
  const valid: NavigationTreeItemProps[] = [
    { label: 'Letters' },
    { label, textValue: 'Letters' },
    { href: '/letters', label: 'Letters', target: '_blank' },
    // Rows of data where only some have a page.
    { href: undefined, label: 1902 },
  ];
  // @ts-expect-error typing to jump needs the label's text
  const silent: NavigationTreeItemProps = { label };
  // @ts-expect-error a target needs an href
  const nowhere: NavigationTreeItemProps = {
    label: 'Letters',
    target: '_blank',
  };
  expect([...valid, silent, nowhere]).toHaveLength(6);
});
