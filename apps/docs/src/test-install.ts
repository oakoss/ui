// Installs every registry item into a fresh copy of tooling/install-fixture
// the way the installation page says, then typechecks, builds and renders
// it, so an item that ships a broken file or misses a dependency fails here.
// The registry is this tree's, served from 127.0.0.1. A second app installs
// the latest release from the site, edits a file, then adds this tree's
// items without overwriting, as an app that upgrades does. KEEP_INSTALL=1
// keeps both apps for a look afterwards. INSTALL_LATEST=1, the weekly run,
// uses shadcn@latest and drops the fixture's lockfile, as a new app gets
// them, and skips the upgrade. See docs/research/0013-code-layout-and-strings.md.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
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
  checkRender,
  itemNames,
  listen,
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
const work = mkdtempSync(path.join(tmpdir(), 'oakoss-install-'));
const served = path.join(work, 'served');
const server = serve(served);
// The upgraded app keeps this line in the file it edited.
const edit = '// Edited by the app.';

try {
  const origin = `http://127.0.0.1:${String(await listen(server))}`;
  const items = buildRegistry(`${origin}/r`);
  const fresh = await installFixture('fresh');
  await shadcnStep(fresh, 'shadcn init', ['init', `${origin}/r/base.json`]);
  await addItems(fresh, items);
  await finish(fresh, origin);
  if (!isLatest) await upgrade(origin, items);
} finally {
  server.close();
  if (process.env.KEEP_INSTALL === '1') {
    process.stdout.write(`Kept the installed apps in ${work}\n`);
  } else {
    rmSync(work, { force: true, recursive: true });
  }
}

function addItems(app: string, items: string[]) {
  const names = items.map((name) => `@oakoss/${name}`);
  return shadcnStep(app, `shadcn add ${String(items.length)} items`, [
    'add',
    ...names,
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
  return itemNames(
    readFileSync(path.join(root, 'packages/ui/registry.json'), 'utf-8'),
  );
}

// Typechecks, builds under /<name>/ and renders the app.
async function finish(app: string, origin: string) {
  const name = path.basename(app);
  writeSmoke(app, docs);
  await step(app, 'typecheck', ['pnpm', 'exec', 'tsc', '--noEmit']);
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
  // npm can fail for a moment; one retry, on the install alone.
  try {
    await step(app, 'install the fixture', install);
  } catch {
    await step(app, 'install the fixture, again', install);
  }
  return app;
}

function latestTag(): string {
  const tags = run('git', ['tag', '--list', 'v*', '--sort=-v:refname'], root);
  const [tag] = tags.split('\n', 1);
  if (tag === undefined || tag === '') throw new Error('no release tag');
  return tag;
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

// The latest release from the site, an edit to an installed file, then this
// tree's items from 127.0.0.1 without --overwrite, so a file the app changed
// keeps its copy.
async function upgrade(origin: string, items: string[]) {
  const tag = latestTag();
  const app = await installFixture('upgrade');
  const release = `${siteUrl}/${tag}/r`;
  await shadcnStep(app, `shadcn init (${tag})`, [
    'init',
    `${release}/base.json`,
  ]);
  await addItems(
    app,
    itemNames(run('git', ['show', `${tag}:packages/ui/registry.json`], root)),
  );
  const field = path.join(app, 'src/components/ui/inputs/field.tsx');
  writeFileSync(field, `${edit}\n${readFileSync(field, 'utf-8')}`);
  pointRegistry(app, `${origin}/r`);
  await addItems(app, items);
  if (!readFileSync(field, 'utf-8').startsWith(edit)) {
    throw new Error('adding items replaced field.tsx the app had edited');
  }
  await finish(app, origin);
}
