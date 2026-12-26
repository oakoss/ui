import { expect, test } from 'vitest';

import type { ActionGroupProps } from '#/components/ui/inputs/action-group';

// Checked by typecheck: each @ts-expect-error fails the build if its line
// starts compiling.
test('the role follows the name, and icon sizes go on each Button', () => {
  // @ts-expect-error a named group is a group and an unnamed one presentation
  const withRole: ActionGroupProps = { role: 'toolbar' };
  // @ts-expect-error a group-wide icon size would skip Button's name check
  const iconSize: ActionGroupProps = { size: 'icon' };
  expect([withRole, iconSize]).toHaveLength(2);
});
