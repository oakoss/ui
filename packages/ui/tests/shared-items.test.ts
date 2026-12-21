import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { assert, describe, expect, test } from 'vitest';

import { version } from '../package.json';
import ui from '../registry.json';

type Exported = { type: boolean; value: boolean };

type Registry = typeof ui;

const owners = Map.groupBy(
  ui.items.flatMap(({ files = [], name }) =>
    files.map(({ path }) => ({ name, path })),
  ),
  ({ path }) => path,
);
const copies = [...owners]
  .filter(([, items]) => items.length > 1)
  .map(([path, items]) => ({ items: items.map(({ name }) => name), path }));

function compareVersions(a: number[], b: number[]): number {
  const differs = a.findIndex((part, index) => part !== b[index]);
  return differs === -1 ? 0 : (a[differs] ?? 0) - (b[differs] ?? 0);
}

// An `export type` or `import type` anywhere along an alias chain leaves the
// name usable only as a type, whatever it resolves to; a `declare` outside a
// .d.ts emits nothing.
function exported(
  checker: ts.TypeChecker,
  symbol: ts.Symbol,
  path: string,
): Exported {
  let isTypeOnly = false;
  let target: ts.Symbol | undefined = symbol;
  while (target !== undefined && (target.flags & ts.SymbolFlags.Alias) !== 0) {
    const declarations = target.declarations ?? [];
    if (declarations.some((declaration) => isFromAnotherFile(declaration)))
      throw new Error(`${path}: ${symbol.name} takes other files to list`);
    isTypeOnly ||= declarations.some((declaration) =>
      ts.isTypeOnlyImportOrExportDeclaration(declaration),
    );
    target = checker.getImmediateAliasedSymbol(target);
  }
  const flags = target?.flags ?? 0;
  const isEmitted =
    path.endsWith('.d.ts') ||
    (target?.declarations ?? []).some(
      (declaration) =>
        (ts.getCombinedModifierFlags(declaration) &
          ts.ModifierFlags.Ambient) ===
        0,
    );
  return {
    type: (flags & ts.SymbolFlags.Type) !== 0,
    value: !isTypeOnly && isEmitted && (flags & ts.SymbolFlags.Value) !== 0,
  };
}

// Imports stay unresolved, so each file is read on its own.
function exportsOf(path: string, source: string): Map<string, Exported> {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const host = ts.createCompilerHost({});
  const program = ts.createProgram({
    host: {
      ...host,
      getSourceFile: (name, ...rest) =>
        name === path ? file : host.getSourceFile(name, ...rest),
    },
    options: { jsx: ts.JsxEmit.Preserve, noLib: true, noResolve: true },
    rootNames: [path],
  });
  if (program.getSourceFile(path) !== file)
    throw new Error(`${path}: not read as given; use a normalized path`);
  const [error] = program.getSyntacticDiagnostics(file);
  if (error !== undefined)
    throw new Error(
      `${path}: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`,
    );
  const unlisted = file.statements.find(
    (statement) =>
      (ts.isExportDeclaration(statement) &&
        statement.exportClause === undefined) ||
      (ts.isExportAssignment(statement) && statement.isExportEquals === true),
  );
  if (unlisted !== undefined)
    throw new Error(
      `${path}: \`${unlisted.getText(file)}\` takes other files to list`,
    );
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(file);
  if (module === undefined) return new Map();
  return new Map(
    checker
      .getExportsOfModule(module)
      .map((symbol) => [symbol.name, exported(checker, symbol, path)]),
  );
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf-8' });
}

function isFromAnotherFile(declaration: ts.Declaration): boolean {
  return (
    ts.isImportSpecifier(declaration) ||
    ts.isImportClause(declaration) ||
    ts.isNamespaceImport(declaration) ||
    ts.isNamespaceExport(declaration) ||
    (ts.isImportEqualsDeclaration(declaration) &&
      ts.isExternalModuleReference(declaration.moduleReference)) ||
    (ts.isExportSpecifier(declaration) &&
      declaration.parent.parent.moduleSpecifier !== undefined)
  );
}

function lostExports(
  before: Map<string, Exported>,
  after: Map<string, Exported>,
): string[] {
  return [...before]
    .map(([name, was]) => {
      const now = after.get(name);
      if (now === undefined) return name;
      const lost = [
        was.value && !now.value && 'value',
        was.type && !now.type && 'type',
      ].filter((side) => side !== false);
      return lost.length === 0
        ? undefined
        : `${name} (lost its ${lost.join(' and ')})`;
    })
    .filter((entry) => entry !== undefined);
}

function released(tag: string | undefined): string[] {
  if (tag === undefined) return [];
  const registry: Registry = JSON.parse(
    git('show', `${tag}:packages/ui/registry.json`),
  );
  return sharedPaths(registry);
}

// The newest release tag at or below package.json's version, so a version PR,
// or main before its new tag lands, compares against the release before it.
function releaseTag(): string | undefined {
  const current = versionParts(`v${version}`);
  return git('tag', '--list', 'v*')
    .split('\n')
    .filter((tag) => /^v\d+\.\d+\.\d+$/u.test(tag))
    .filter((tag) => compareVersions(versionParts(tag), current) <= 0)
    .toSorted((a, b) => compareVersions(versionParts(a), versionParts(b)))
    .at(-1);
}

function sharedPaths(registry: Registry): string[] {
  return registry.items
    .filter(({ type }) => type === 'registry:item')
    .flatMap(({ files = [] }) => files.map(({ path }) => path))
    .filter((path) => /\.tsx?$/u.test(path));
}

function source(path: string): string | undefined {
  const file = fileURLToPath(new URL(`../${path}`, import.meta.url));
  return existsSync(file) ? readFileSync(file, 'utf-8') : undefined;
}

function versionParts(tag: string): number[] {
  return tag.slice(1).split('.').map(Number);
}

// A copy in a second item's files lets whichever installs last overwrite the
// other's; items reach shared code through registryDependencies.
test('no file is in two items', () => {
  expect(owners.get('src/lib/cx.ts')?.map(({ name }) => name)).toEqual(['cx']);
  expect(copies).toEqual([]);
});

// An app keeps a shared file another item installed; a component updated
// later still imports what that file exported then.
describe('shared files keep the exports they had at the last release', () => {
  const tag = releaseTag();
  const paths = released(tag);
  const shared = new Set(sharedPaths(ui));

  test('a release tag is fetched', () => {
    expect(
      tag,
      `No release tag at or below v${version}; fetch tags (git fetch --tags).`,
    ).toBeDefined();
    expect(paths, `${tag} shipped no shared cx.ts`).toContain('src/lib/cx.ts');
  });

  test.each(paths)('%s', (path) => {
    const now = source(path);
    assert(now !== undefined, `${path} is gone since ${tag}`);
    expect(shared, `${path} left the shared items`).toContain(path);
    const before = exportsOf(path, git('show', `${tag}:packages/ui/${path}`));
    expect(
      lostExports(before, exportsOf(path, now)),
      `${path} lost exports since ${tag}`,
    ).toEqual([]);
  });
});

// Each name as value, type, value+type, or none for a type-only alias.
function read(path: string, text: string): Record<string, string> {
  return Object.fromEntries(
    [...exportsOf(path, text)].map(([name, { type, value }]) => [
      name,
      [value && 'value', type && 'type'].filter(Boolean).join('+') || 'none',
    ]),
  );
}

test('exportsOf lists each name as a value or a type', () => {
  const fixture = [
    'export const a = 1, { b } = o, [c] = l;',
    'export function d() {}',
    'export class E {}',
    'export enum F {}',
    'export namespace G { export const v = 1; }',
    'export type H = string;',
    'export interface I {}',
    'const j = 1; type K = 1; export { j, j as l, type K };',
    'namespace M { export class C {} } import N = M.C; export type { N };',
    'export default function () {}',
    'function p() {} export type { p }; export { type p as q };',
    'export declare function r(): void;',
    'const notExported = 1;',
  ].join('\n');
  expect(read('a.ts', fixture)).toEqual({
    a: 'value',
    b: 'value',
    c: 'value',
    d: 'value',
    default: 'value',
    E: 'value+type',
    F: 'value+type',
    G: 'value',
    H: 'type',
    I: 'type',
    j: 'value',
    K: 'type',
    l: 'value',
    N: 'type',
    p: 'none',
    q: 'none',
    r: 'none',
  });
});

test('exportsOf parses each file as its own extension', () => {
  // As TSX, `<T>(t: T) => t` opens a JSX element and swallows the export.
  expect(
    read('a.ts', 'const id = <T>(t: T) => t; export const x = 1;'),
  ).toEqual({ x: 'value' });
  expect(read('a.tsx', 'export const x = <div />;')).toEqual({ x: 'value' });
  expect(
    read('a.d.ts', 'export interface X {} export declare const y: 1;'),
  ).toEqual({ X: 'type', y: 'value' });
});

test.each([
  ['a.ts', 'export const x = ;', /a\.ts:/u],
  ['./a.ts', 'export const x = 1;', /normalized/u],
  ['a.ts', "export * from './x';", /other files/u],
  ['a.ts', "export * as x from './x';", /other files/u],
  ['a.ts', "export { x } from './x';", /other files/u],
  ['a.ts', "import { x } from './x'; export { x };", /other files/u],
  ['a.ts', "import x from './x'; export { x };", /other files/u],
  ['a.ts', "import * as x from './x'; export { x };", /other files/u],
  ['a.ts', "import x = require('./x'); export { x };", /other files/u],
  ['a.ts', 'const x = 1; export = x;', /other files/u],
])('exportsOf refuses %s: %s', (path, text, error) => {
  expect(() => read(path, text)).toThrow(error);
});

// `a` exported with the sides named ('v' value, 't' type); undefined: not at all.
function sides(spec: string | undefined): Map<string, Exported> {
  if (spec === undefined) return new Map();
  return new Map([
    ['a', { type: spec.includes('t'), value: spec.includes('v') }],
  ]);
}

test.each([
  ['vt', 't', ['a (lost its value)']],
  ['vt', 'v', ['a (lost its type)']],
  ['vt', '', ['a (lost its value and type)']],
  ['t', undefined, ['a']],
  ['v', 'vt', []],
])('lostExports from %s to %s', (before, after, lost) => {
  expect(lostExports(sides(before), sides(after))).toEqual(lost);
});
