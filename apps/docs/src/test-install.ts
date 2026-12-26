// docs/best-practices/registry.md says what this checks. KEEP_INSTALL=1
// keeps both apps. INSTALL_LATEST=1, the weekly run, uses shadcn@latest and
// drops the fixture's lockfile, as a new app gets them, and skips the
// upgrade. INSTALL_REACT=floor, or an exact version, pins the fresh app's
// React and its types and skips the upgrade, which no React version changes.
// See docs/research/0013-code-layout-and-strings.md.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  checkReact,
  checkRender,
  itemNames,
  listen,
  pinnedReact,
  reactPins,
  reportSizes,
  serve,
  step,
  writeSmoke,
} from '#/lib/install-app';
import { isItem, namespaceUrl, releaseFile } from '#/lib/registry-release';
import { siteUrl } from '#/lib/site';

const docs = path.join(import.meta.dirname, '..');
const isLatest = process.env.INSTALL_LATEST === '1';
const shadcn = isLatest
  ? ['pnpm', 'dlx', 'shadcn@latest']
  : [path.join(docs, 'node_modules/.bin/shadcn')];
const root = run('git', ['rev-parse', '--show-toplevel'], docs).trim();
const registryJson = readFileSync(
  path.join(root, 'packages/ui/registry.json'),
  'utf-8',
);
const react = pinnedReact(root, process.env.INSTALL_REACT ?? '');
const work = mkdtempSync(path.join(tmpdir(), 'oakoss-install-'));
const served = path.join(work, 'served');
const server = serve(served);

try {
  const origin = `http://127.0.0.1:${String(await listen(server))}`;
  const items = buildRegistry(`${origin}/r`);
  const fresh = await installFixture('fresh');
  await shadcnStep(fresh, 'shadcn init', ['init', `${origin}/r/base.json`]);
  await addItems(fresh, items);
  const files = itemFiles(fresh, registryJson);
  const missing = files.filter((file) => !existsSync(path.join(fresh, file)));
  if (missing.length > 0) {
    throw new Error(`shadcn add didn't write ${missing.join(', ')}`);
  }
  if (react !== undefined) checkReact(fresh, react);
  await finish(fresh, origin);
  if (!isLatest && react === undefined) {
    await upgrade(origin, items, fresh, files);
  }
} finally {
  server.close();
  if (process.env.KEEP_INSTALL === '1') {
    process.stdout.write(`Kept the installed apps in ${work}\n`);
  } else {
    rmSync(work, { force: true, recursive: true });
  }
}

function addItems(app: string, items: string[], flags: string[] = []) {
  const names = items.map((name) => `@oakoss/${name}`);
  return shadcnStep(app, `shadcn add ${String(items.length)} items`, [
    'add',
    ...names,
    ...flags,
  ]);
}

// Writes this tree's registry into served/r, every dependency pointing at
// `dir`.
function buildRegistry(dir: string): string[] {
  const built = path.join(work, 'built');
  const bin = path.join(docs, 'node_modules/.bin/shadcn');
  run(bin, ['build', 'registry.json', '-c', root, '-o', built], root);
  const out = path.join(served, 'r');
  mkdirSync(out, { recursive: true });
  for (const file of readdirSync(built)) {
    const json: unknown = JSON.parse(
      readFileSync(path.join(built, file), 'utf-8'),
    );
    writeFileSync(path.join(out, file), JSON.stringify(releaseFile(json, dir)));
  }
  return itemNames(registryJson);
}

// npm and ui.oakoss.dev can fail for a moment, which says nothing about this
// tree, so a step that only downloads from them gets one retry.
async function downloadStep(app: string, name: string, command: string[]) {
  try {
    await step(app, name, command);
  } catch {
    await step(app, `${name}, again`, command);
  }
}

async function finish(app: string, origin: string) {
  const name = path.basename(app);
  writeSmoke(app, docs);
  await step(app, 'typecheck', ['pnpm', 'exec', 'tsc', '--noEmit']);
  // An app that builds declaration files names every exported type, which
  // a plain typecheck never does.
  await step(app, 'declarations', [
    'pnpm',
    'exec',
    'tsc',
    '--noEmit',
    'false',
    '--declaration',
    '--emitDeclarationOnly',
    '--outDir',
    'declarations',
  ]);
  await step(app, 'build', [
    'pnpm',
    'exec',
    'vite',
    'build',
    `--base=/${name}/`,
  ]);
  reportSizes(app, `${name} app assets`);
  cpSync(path.join(app, 'dist'), path.join(served, name), { recursive: true });
  process.stdout.write('- render\n');
  await checkRender(`${origin}/${name}/`);
}

async function installFixture(name: string): Promise<string> {
  const app = path.join(work, name);
  process.stdout.write(`${name} app\n`);
  cpSync(path.join(root, 'tooling/install-fixture'), app, {
    filter: (source) =>
      !source.includes(`${path.sep}node_modules`) &&
      !(isLatest && source.endsWith('pnpm-lock.yaml')),
    recursive: true,
  });
  const install = ['pnpm', 'install', '--ignore-workspace'];
  if (!isLatest) install.push('--frozen-lockfile');
  await downloadStep(app, 'install the fixture', install);
  if (react !== undefined) {
    const pin = ['pnpm', 'add', '--ignore-workspace', ...reactPins(react)];
    await downloadStep(app, `pin React ${react}`, pin);
  }
  return app;
}

// Each registry file target as a path in the app, via its components.json
// aliases.
function itemFiles(app: string, registryJson: string): string[] {
  const config: unknown = JSON.parse(
    readFileSync(path.join(app, 'components.json'), 'utf-8'),
  );
  const aliases =
    isItem(config) && isItem(config.aliases) ? config.aliases : {};
  const registry: unknown = JSON.parse(registryJson);
  if (!isItem(registry) || !Array.isArray(registry.items)) {
    throw new Error('registry.json has no items');
  }
  const targets = new Set<string>();
  for (const item of registry.items) {
    if (!isItem(item) || item.type === 'registry:base') continue;
    if (item.files !== undefined && !Array.isArray(item.files)) {
      throw new TypeError(`${String(item.name)} has files that aren't a list`);
    }
    const itemFiles = Array.isArray(item.files) ? item.files : [];
    for (const file of itemFiles) {
      if (!isItem(file) || typeof file.target !== 'string') {
        throw new TypeError(`${String(item.name)} has a file with no target`);
      }
      const [alias = '', ...rest] = file.target.split('/');
      const dir = alias.startsWith('@') ? aliases[alias.slice(1)] : alias;
      if (typeof dir !== 'string') {
        throw new TypeError(`components.json has no alias for ${file.target}`);
      }
      targets.add(path.join(dir.replace(/^@\//u, 'src/'), ...rest));
    }
  }
  return [...targets];
}

// A pre-release sorts above its release.
function latestTag(): string {
  const tags = run('git', ['tag', '--list', 'v*', '--sort=-v:refname'], root);
  const tag = tags.split('\n').find((name) => /^v\d+\.\d+\.\d+$/u.test(name));
  if (tag === undefined) throw new Error('no release tag');
  return tag;
}

// shadcn add never deletes, so a file this tree stopped shipping stays in an
// upgraded app, where it can hold its own copy of state the new files moved.
function noteDropped(app: string, tag: string, releasedRegistry: string) {
  const shipped = new Set(itemFiles(app, registryJson));
  for (const file of itemFiles(app, releasedRegistry)) {
    if (shipped.has(file) || !existsSync(path.join(app, file))) continue;
    process.stdout.write(
      `::notice title=Upgrade::${tag} shipped ${file}, which this release doesn't: apps must delete it\n`,
    );
  }
}

function pointRegistry(app: string, dir: string) {
  const file = path.join(app, 'components.json');
  const config: unknown = JSON.parse(readFileSync(file, 'utf-8'));
  if (!isItem(config)) throw new Error('components.json is not an object');
  const registries = isItem(config.registries) ? config.registries : {};
  config.registries = { ...registries, '@oakoss': namespaceUrl(dir) };
  writeFileSync(file, JSON.stringify(config, undefined, 2));
}

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: 'utf-8', stdio: 'pipe' });
}

function shadcnStep(app: string, name: string, args: string[]) {
  return step(app, name, [...shadcn, ...args, '--yes']);
}

// Without a terminal, add without --overwrite (shadcn 4.24.1) exits 0 at the
// first file that differs and writes nothing more, so it overwrites.
async function upgrade(
  origin: string,
  items: string[],
  fresh: string,
  files: string[],
) {
  const tag = latestTag();
  const app = await installFixture('upgrade');
  const release = `${siteUrl}/${tag}/r`;
  const released = (name: string, ...args: string[]) =>
    downloadStep(app, `${name} (${tag})`, [...shadcn, ...args, '--yes']);
  await released('shadcn init', 'init', `${release}/base.json`);
  const releasedRegistry = run(
    'git',
    ['show', `${tag}:packages/ui/registry.json`],
    root,
  );
  const releasedItems = itemNames(releasedRegistry).map(
    (name) => `@oakoss/${name}`,
  );
  await released('shadcn add', 'add', ...releasedItems);
  const field = path.join(app, 'src/components/ui/inputs/field.tsx');
  const releasedField = readFileSync(field, 'utf-8');
  pointRegistry(app, `${origin}/r`);
  await addItems(app, items, ['--overwrite']);
  // An app can keep its edited copy only while ours hasn't changed; once it
  // has, the app must take the new one, so the run says so instead of failing.
  const isKept = readFileSync(field, 'utf-8') === releasedField;
  if (isKept) {
    writeFileSync(field, `// Edited by the app.\n${releasedField}`);
  } else {
    process.stdout.write(
      `::notice title=Upgrade::field.tsx changed since ${tag}: apps that edited it must merge the new copy\n`,
    );
  }
  const stale = files.filter((file) => {
    const upgraded = path.join(app, file);
    if (isKept && upgraded === field) return false;
    return (
      !existsSync(upgraded) ||
      readFileSync(upgraded, 'utf-8') !==
        readFileSync(path.join(fresh, file), 'utf-8')
    );
  });
  if (stale.length > 0) {
    throw new Error(`the upgrade left the release's ${stale.join(', ')}`);
  }
  noteDropped(app, tag, releasedRegistry);
  await finish(app, origin);
}
