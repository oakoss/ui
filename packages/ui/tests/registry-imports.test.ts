import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';

import ui from '../registry.json';

// The consumer's app supplies these, so items don't list them.
const provided = new Set(['react', 'react-dom']);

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

const shipped = ui.items.flatMap(({ dependencies, files, name }) => {
  if (files === undefined) return [];
  const installed = installedPaths(name);
  const imports = files.flatMap(({ path: from }) =>
    importsOf(from).map((specifier) => ({
      local: localPath(from, specifier),
      specifier,
    })),
  );
  const listed = new Set(dependencies?.map((dep) => packageName(dep)));
  const unlistedFiles = imports
    .flatMap(({ local }) => local ?? [])
    .filter((file) => installed.every((each) => !each.startsWith(`${file}.`)));
  const unlistedPackages = imports
    .filter(({ local }) => local === undefined)
    .map(({ specifier }) => packageName(specifier))
    .filter((pkg) => !provided.has(pkg) && !listed.has(pkg));
  return { name, unlistedFiles, unlistedPackages };
});

describe.each(shipped)('$name', ({ unlistedFiles, unlistedPackages }) => {
  test('lists every local file it imports', () => {
    expect(unlistedFiles).toEqual([]);
  });

  test('lists every package it imports as a dependency', () => {
    expect(unlistedPackages).toEqual([]);
  });
});
