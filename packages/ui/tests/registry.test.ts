import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';

import root from '../../../registry.json';
import ui from '../registry.json';
import { forked } from './forked';

const addresses = new Set(ui.items.map((item) => `oakoss/ui/${item.name}`));
const deps = ui.items.flatMap((item) => item.registryDependencies ?? []);

test('the root registry includes only the files checked here', () => {
  expect(root.include).toEqual(['packages/ui/registry.json']);
});

test('registryDependencies point at items in this repo', () => {
  expect(deps.length).toBeGreaterThan(0);
  expect(deps.filter((dep) => !addresses.has(dep))).toEqual([]);
});

// Each port's base: React Aria's, except Table's Radix one (docs/research/0002).
const bases: Record<string, string> = {
  ...Object.fromEntries(forked.map((name) => [name, 'aria'])),
  table: 'radix',
};
const upstreams = new Map(
  ui.items.map((item) => [item.name, item.meta?.upstream]),
);

const ported = ui.items
  .filter((item) => item.meta?.upstream !== undefined)
  .map((item) => item.name);

// An item that names an upstream is a port, so the check below covers it.
test('every item naming an upstream is listed as forked', () => {
  expect(ported.filter((name) => !forked.includes(name))).toEqual([]);
});

// Diffing upstream between this commit and a newer one finds fixes to port.
test.each(forked.map((name) => [name, bases[name]]))(
  '%s names the upstream commit and file it came from',
  (name, base) => {
    expect(upstreams.get(name)).toMatch(
      new RegExp(
        String.raw`^shadcn-ui/ui@[\da-f]{7,40}:apps/v4/registry/bases/${base}/ui/${name}\.tsx$`,
        'u',
      ),
    );
  },
);

// No field import needs Input; the dependency installs it for code using both.
test('field keeps installing Input', () => {
  const field = ui.items.find(({ name }) => name === 'field');
  expect(field?.registryDependencies).toContain('oakoss/ui/input');
});

// Tailwind drops the plugin's pressed:/pending: variants without it; shadcn
// merges the theme's css and devDependencies into every install.
test('the theme installs the React Aria Tailwind plugin', () => {
  const theme = ui.items.find(({ name }) => name === 'theme');
  expect(theme).toMatchObject({
    css: { '@plugin tailwindcss-react-aria-components': {} },
    devDependencies: ['tailwindcss-react-aria-components'],
  });
});

// Without it an app gets Tailwind's own rtl:, with no error.
test('the theme ships direction.css', () => {
  const variants = ui.items
    .filter(({ name }) => name === 'theme')
    .flatMap((item) => cssRules(item))
    .filter((rule) => rule.startsWith('@custom-variant'));
  const source = readFileSync(
    new URL('../src/styles/direction.css', import.meta.url),
    'utf-8',
  );
  expect(variants).toHaveLength(2);
  expect(minified(variants.map((rule) => `${rule};`).join(''))).toBe(
    minified(source),
  );
});

// Only init writes `config` (apply takes no GitHub registry address), and
// without `extends: none` init also installs shadcn's own style. shadcn
// rewrites icons to the library's imports but installs no package for it.
test('the base item sets the icon library and installs the theme', () => {
  const base = ui.items.find(({ name }) => name === 'base');
  expect(base).toMatchObject({
    config: { iconLibrary: 'lucide' },
    dependencies: ['lucide-react'],
    extends: 'none',
    registryDependencies: ['oakoss/ui/theme'],
    type: 'registry:base',
  });
});

// The theme item's cssVars can't carry color-scheme, so the base item does.
test('the base item sets the color-scheme theme.css sets', () => {
  const theme = readFileSync(
    new URL('../src/styles/theme.css', import.meta.url),
    'utf-8',
  );
  const scheme = (selector: string) =>
    new RegExp(`^${selector} \\{\\s*color-scheme: (\\w+);`, 'mu').exec(
      theme,
    )?.[1];
  expect(ui.items.find(({ name }) => name === 'base')).toMatchObject({
    css: {
      ':root': { 'color-scheme': scheme(':root') },
      '.dark': { 'color-scheme': scheme(String.raw`\.dark`) },
    },
  });
});

function baseLayer(): unknown {
  const base = ui.items.find(({ name }) => name === 'base');
  const css = base && 'css' in base ? base.css : undefined;
  return css && '@layer base' in css ? css['@layer base'] : undefined;
}

function cssRules(item: (typeof ui.items)[number]): string[] {
  return Object.keys('css' in item ? (item.css ?? {}) : {});
}

function minified(css: string): string {
  return css
    .replaceAll(/\/\*[\s\S]*?\*\//gu, '')
    .replaceAll(/\s*([{}:;,])\s*/gu, '$1')
    .replaceAll(/\s+/gu, ' ')
    .trim();
}

// A registry `css` object as the stylesheet text shadcn writes for it.
function stylesheet(rules: unknown): string {
  if (typeof rules !== 'object' || rules === null) return '';
  return Object.entries(rules)
    .map(([key, value]) =>
      typeof value === 'string'
        ? `${key}:${value};`
        : `${key}{${stylesheet(value)}}`,
    )
    .join('');
}

test('the base item ships base.css', () => {
  const layer = baseLayer();
  const source = readFileSync(
    new URL('../src/styles/base.css', import.meta.url),
    'utf-8',
  );
  expect(minified(stylesheet({ '@layer base': layer }))).toBe(minified(source));
});

const styled = ui.items.filter(
  (item) => item.type === 'registry:ui' && ('css' in item || 'cssVars' in item),
);

function isVariant([key]: [string, unknown]) {
  return key.startsWith('@custom-variant ');
}

// An item's CSS as shadcn 4.21.4 writes it: variants on top, the rest @theme inline.
function themeBlock(item: (typeof ui.items)[number]): string {
  const theme = ('cssVars' in item ? item.cssVars.theme : undefined) ?? {};
  const variables = Object.entries(theme)
    .map(([key, value]) => `--${key}:${String(value)};`)
    .join('');
  const rules = Object.entries('css' in item ? (item.css ?? {}) : {});
  const variants = rules.filter((rule) => isVariant(rule));
  const themed = rules.filter((rule) => !isVariant(rule));
  const block =
    variables === '' && themed.length === 0
      ? ''
      : `@theme inline{${variables}${stylesheet(Object.fromEntries(themed))}}`;
  return `${variants.map(([key]) => `${key};`).join('')}${block}`;
}

// Storybook and the docs load the same CSS from src/styles/<item>.css.
test.each(styled.map((item) => [item.name, item] as const))(
  '%s ships its stylesheet',
  (name, item) => {
    const source = readFileSync(
      new URL(`../src/styles/${name}.css`, import.meta.url),
      'utf-8',
    );
    expect(minified(themeBlock(item))).toBe(minified(source));
  },
);

test('a component stylesheet reaches Storybook and the docs', () => {
  const globals = readFileSync(
    new URL('../src/styles/globals.css', import.meta.url),
    'utf-8',
  );
  expect(styled.length).toBeGreaterThan(0);
  for (const { name } of styled) {
    expect(globals).toContain(`@import './${name}.css';`);
  }
});

function isThemeless(item: (typeof ui.items)[number]): boolean {
  return (
    item.type === 'registry:ui' &&
    !(item.registryDependencies ?? []).includes('oakoss/ui/theme')
  );
}

test('every component depends on the theme', () => {
  expect(ui.items.filter(isThemeless).map(({ name }) => name)).toEqual([]);
});

// Longest folder first, so ui/ wins over components/.
const aliases = [
  ['src/components/ui/', '@ui/'],
  ['src/components/', '@components/'],
  ['src/hooks/', '@hooks/'],
  ['src/lib/', '@lib/'],
] as const;

function aliasedTarget(path: string) {
  const alias = aliases.find(([folder]) => path.startsWith(folder));
  return alias && `${alias[1]}${path.slice(alias[0].length)}`;
}

const misplaced = ui.items.flatMap(({ files = [] }) =>
  files
    .filter(({ target }) => target.startsWith('@'))
    .filter(({ path, target }) => target !== aliasedTarget(path))
    .map(({ path }) => path),
);

// The same-name check reads paths, and shadcn installs at targets.
test('each aliased target is the path under its alias', () => {
  expect(misplaced).toEqual([]);
});

const registryPaths = [
  ...new Set(
    ui.items.flatMap(({ files = [] }) => files.map(({ path }) => path)),
  ),
];
const stems = registryPaths.map((path) =>
  path.replace(/^.*\//u, '').replace(/\.[^.]+$/u, ''),
);
const sameNamed = registryPaths.filter(
  (_, index) => stems.indexOf(stems.at(index) ?? '') !== index,
);

// shadcn 4.21.4 rewrites an import by file name across every item one `add`
// installs, named or not, so lib/toast/toast became the toast component's own
// path. Any two items can be added together.
test('no two files in the registry share a name', () => {
  expect(sameNamed).toEqual([]);
});

test('item names are unique', () => {
  const names = ui.items.map(({ name }) => name);
  expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual(
    [],
  );
});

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

describe('imports', () => {
  test('finds items to check', () => {
    expect(shipped.length).toBeGreaterThan(0);
  });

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
    expect(Object.keys(onPurpose).filter((name) => !names.has(name))).toEqual(
      [],
    );
  });
});
