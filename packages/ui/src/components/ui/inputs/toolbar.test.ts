import { expect, test } from 'vitest';

import type { ToolbarProps } from '#/components/ui/inputs/toolbar';

// Checked by typecheck: the @ts-expect-error fails the build if its line
// starts compiling.
test('a toolbar needs a name', () => {
  const valid: ToolbarProps[] = [
    { 'aria-label': 'Image' },
    { 'aria-labelledby': 'image-label', size: 'sm' },
  ];
  // @ts-expect-error a page's toolbars are told apart by name
  const unnamed: ToolbarProps = { size: 'sm' };
  expect([...valid, unnamed]).toHaveLength(3);
});
