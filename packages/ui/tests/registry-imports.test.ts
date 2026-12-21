import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';

import ui from '../registry.json';

// The consumer's app supplies these, so items don't list them.
const provided = new Set(['react', 'react-dom']);

// Entries an item lists though none of its files import them: an app builds
// date values with @internationalized/date, which React Aria doesn't
// re-export, and a companion is meant to install beside the item.
const dateValues = ['@internationalized/date'];
const onPurpose: Record<string, string[]> = {
  calendar: dateValues,
  'calendar-month-year-select': ['oakoss/ui/calendar'],
  'date-field': dateValues,
  'date-picker': dateValues,
  'date-range-picker': dateValues,
  field: ['oakoss/ui/input'],
  'time-field': dateValues,
};

const owners = new Map(
  ui.items.flatMap(({ files = [], name }) =>
    files.map((file) => [withoutExtension(file.path), name] as const),
  ),
);

// TypeScript's scanner also finds side-effect, type-only and multi-line imports.
function importsOf(file: string): string[] {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf-8');
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map(({ fileName }) => fileName);
}

// An item's own files plus every file its registry dependencies install.
function installedPaths(name: string, seen = new Set<string>()): string[] {
  if (seen.has(name)) return [];
  seen.add(name);
  const item = ui.items.find((candidate) => candidate.name === name);
  return [
    ...(item?.files ?? []).map((file) => file.path),
    ...(item?.registryDependencies ?? []).flatMap((dep) =>
      installedPaths(dep.replace('oakoss/ui/', ''), seen),
    ),
  ];
}

// A local import as a path from the package root: `#/` aliases src, and a
// relative import names a file beside the importer.
function localPath(from: string, specifier: string): string | undefined {
  if (specifier.startsWith('#/')) return `src/${specifier.slice(2)}`;
  if (specifier.startsWith('.')) {
    return path.posix.join(path.posix.dirname(from), specifier);
  }
  return undefined;
}

// From an import path or a dependency that pins a range (`pkg@^9`).
function packageName(specifier: string): string {
  const [first = '', second = ''] = specifier.split('/', 2);
  const name = first.startsWith('@') ? `${first}/${second}` : first;
  return name.replace(/(?<=.)@.*/u, '');
}

function withoutExtension(file: string): string {
  return file.replace(/\.[^./]+$/u, '');
}

const shipped = ui.items.flatMap(
  ({ dependencies, files, name, registryDependencies }) => {
    if (files === undefined) return [];
    const installed = installedPaths(name);
    const imports = files.flatMap(({ path: from }) =>
      importsOf(from).map((specifier) => ({
        local: localPath(from, specifier),
        specifier,
      })),
    );
    const localFiles = imports.flatMap(({ local }) => local ?? []);
    const packages = new Set(
      imports
        .filter(({ local }) => local === undefined)
        .map(({ specifier }) => packageName(specifier)),
    );
    const imported = new Set(
      localFiles.flatMap((file) => owners.get(file) ?? []),
    );
    imported.delete(name);
    const items = (registryDependencies ?? []).map((dep) =>
      dep.replace('oakoss/ui/', ''),
    );
    const listed = new Set(dependencies?.map((dep) => packageName(dep)));
    const intended = onPurpose[name] ?? [];
    const entries = new Set([...(registryDependencies ?? []), ...listed]);
    return {
      name,
      unimportedItems: items.filter(
        (item) =>
          item !== 'theme' &&
          !imported.has(item) &&
          !intended.includes(`oakoss/ui/${item}`),
      ),
      unimportedPackages: [...listed].filter(
        (pkg) => !packages.has(pkg) && !intended.includes(pkg),
      ),
      unlistedFiles: localFiles.filter((file) =>
        installed.every((each) => !each.startsWith(`${file}.`)),
      ),
      unlistedIntended: intended.filter((entry) => !entries.has(entry)),
      unlistedItems: [...imported].filter((item) => !items.includes(item)),
      unlistedPackages: [...packages].filter(
        (pkg) => !provided.has(pkg) && !listed.has(pkg),
      ),
    };
  },
);

describe.each(shipped)('$name', (item) => {
  test('lists every local file it imports', () => {
    expect(item.unlistedFiles).toEqual([]);
  });

  test('lists every package it imports as a dependency', () => {
    expect(item.unlistedPackages).toEqual([]);
  });

  // An item that reaches another only through a third loses it when the third
  // stops depending on it.
  test('lists each item it imports from itself', () => {
    expect(item.unlistedItems).toEqual([]);
  });

  test('lists nothing it doesn’t import, and what it lists on purpose', () => {
    expect([...item.unimportedItems, ...item.unimportedPackages]).toEqual([]);
    expect(item.unlistedIntended).toEqual([]);
  });
});

test('each item listed on purpose exists', () => {
  const names = new Set(shipped.map(({ name }) => name));
  expect(Object.keys(onPurpose).filter((name) => !names.has(name))).toEqual([]);
});
