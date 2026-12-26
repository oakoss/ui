import registry from '@oakoss/ui/registry.json' with { type: 'json' };
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

import { isShownAsSource } from '#/lib/registry-paths';

const client = path.join(import.meta.dirname, '../dist/client');
const assets = path.join(client, 'assets');
const serverAssets = path.join(import.meta.dirname, '../dist/server/assets');

function chunks() {
  return readdirSync(assets)
    .filter((file) => file.endsWith('.js'))
    .map((file) => ({ file, size: statSync(path.join(assets, file)).size }));
}

// The file name, without its extension, of every file a Manual tab shows.
function manualSourceStems() {
  return registry.items
    .flatMap((item) => item.files ?? [])
    .filter((file) => isShownAsSource(file))
    .map((file) => path.basename(file.path).replace(/\.[^.]+$/u, ''));
}

// The chunks a docs page's HTML loads with it, and the ones it leaves for later.
function pageChunks() {
  const html = readFileSync(
    path.join(client, 'docs/components/button/index.html'),
    'utf-8',
  );
  return Object.groupBy(chunks(), ({ file }) =>
    html.includes(`/assets/${file}`) ? 'upfront' : 'later',
  );
}

function scriptsContaining(dir: string, text: string) {
  return readdirSync(dir).filter(
    (file) =>
      file.endsWith('.js') &&
      readFileSync(path.join(dir, file), 'utf-8').includes(text),
  );
}

// Over either limit, something got inlined that should load on its own: a
// whole icon set, or the Manual tab's file sources in a page.
it('keeps a page under 1,700 kB of scripts and other chunks under 400 kB', () => {
  const { later = [], upfront = [] } = pageChunks();
  const total = upfront.reduce((sum, { size }) => sum + size, 0);
  expect(total).toBeGreaterThan(1_000_000);
  expect(total).toBeLessThan(1_700_000);
  expect(later.filter(({ size }) => size > 400_000)).toEqual([]);
});

// The theme panel's choices come from a virtual module, so the token package
// that computes them never reaches the browser. The server bundle, which
// serves the theme items, shows the marker still names token code.
it('keeps the token package out of the client', () => {
  const marker = "isn't one of its choices";
  expect(scriptsContaining(serverAssets, marker)).not.toEqual([]);
  expect(scriptsContaining(assets, marker)).toEqual([]);
});

// The Manual tab test tells a file's source chunk from a component's runtime
// chunk of the same name by this prefix.
it('names every Manual source chunk source-<file>-<hash>.js', () => {
  const sourceChunks = new Set(
    chunks().map(({ file }) => /^source-(.+)-[\w-]{8}\.js$/u.exec(file)?.[1]),
  );
  expect(manualSourceStems().filter((stem) => !sourceChunks.has(stem))).toEqual(
    [],
  );
});

it("renders the sidebar's page icons", () => {
  const html = readFileSync(
    path.join(client, 'docs/components/button/index.html'),
    'utf-8',
  );
  expect(html).toMatch(
    /<a[^>]*href="\/docs\/?"[^>]*>(?:(?!<\/a>).)*lucide-book-open/su,
  );
});
