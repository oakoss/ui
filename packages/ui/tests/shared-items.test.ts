import { expect, test } from 'vitest';

import ui from '../registry.json';

const owners = Map.groupBy(
  ui.items.flatMap(({ files = [], name }) =>
    files.map(({ path }) => ({ name, path })),
  ),
  ({ path }) => path,
);
const copies = [...owners]
  .filter(([, items]) => items.length > 1)
  .map(([path, items]) => ({ items: items.map(({ name }) => name), path }));

// A copy in a second item's files lets whichever installs last overwrite the
// other's; items reach shared code through registryDependencies.
test('no file is in two items', () => {
  expect(owners.get('src/lib/cx.ts')?.map(({ name }) => name)).toEqual(['cx']);
  expect(copies).toEqual([]);
});
