import { expect, test } from 'vitest';

import ui from '../registry.json';

const shared = ui.items.filter(({ type }) => type === 'registry:item');
const sharedPaths = shared.flatMap(({ files = [] }) =>
  files.map(({ path }) => path),
);
const copies = sharedPaths
  .map((path) => ({
    items: ui.items
      .filter(({ files = [] }) => files.some((file) => file.path === path))
      .map(({ name }) => name),
    path,
  }))
  .filter(({ items }) => items.length > 1);

// A copy in a second item's files lets whichever installs last overwrite the
// other's; items reach shared code through registryDependencies.
test('files a shared item ships are in no other item', () => {
  expect(shared.map(({ name }) => name)).toContain('field-validation');
  expect(copies).toEqual([]);
});
