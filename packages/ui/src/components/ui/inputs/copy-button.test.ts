import { expect, test } from 'vitest';

import type { CopyButtonProps } from '#/components/ui/inputs/copy-button';

// Checked by typecheck: each @ts-expect-error fails the build if its line
// starts compiling.
test('a button with only its icon needs an accessible name', () => {
  const text = 'T624-1496';
  const valid: CopyButtonProps[] = [
    { children: 'Copy', text },
    { 'aria-label': 'Copy', size: 'icon', text: () => text },
    { 'aria-labelledby': 'reference', text },
  ];
  // @ts-expect-error neither a label nor a name
  const unnamed: CopyButtonProps = { text };
  // @ts-expect-error an icon size needs a name whatever it holds
  const labelled: CopyButtonProps = { children: 'Copy', size: 'icon', text };
  const fetched = () => Promise.resolve(text);
  // @ts-expect-error a browser can refuse text that arrives after the press
  const late: CopyButtonProps = { children: 'Copy', text: fetched };
  expect([...valid, unnamed, labelled, late]).toHaveLength(6);
});
