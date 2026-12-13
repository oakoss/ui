import { expect, test } from 'vitest';

import type {
  DecorationIds,
  useFieldDecorations,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';

type Decorated = ReturnType<typeof useFieldDecorations>;
type Shortcut = ReturnType<typeof useFieldShortcut<object>>;

// Checked by typecheck: a line fails the build if its type stops holding. A
// field either describes itself with its decorations or names itself with
// them, never both.
test('each hook hands out one use of the decoration ids', () => {
  // useFieldShortcut puts the ids in fieldProps only, under any key.
  const shortcutHasNoIds: [
    Extract<Shortcut[keyof Shortcut], DecorationIds>,
  ] extends [never]
    ? true
    : false = true;
  // @ts-expect-error useFieldDecorations has no props to describe
  const decoratedProps: Decorated['fieldProps'] = {};
  expect([shortcutHasNoIds, decoratedProps]).toHaveLength(2);
});
