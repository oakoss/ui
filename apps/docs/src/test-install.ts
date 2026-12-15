// Installs every registry item into a fresh copy of tooling/install-fixture
// the way the installation page says, then typechecks and builds it, so an
// item that ships a broken file or misses a dependency fails here. The
// registry is this tree's, served from 127.0.0.1. KEEP_INSTALL=1 keeps the
// app for a look afterwards. INSTALL_LATEST=1, the weekly run, uses
// shadcn@latest and drops the fixture's lockfile, as a new app gets them.
// See docs/research/0013-code-layout-and-strings.md.
import { execFile, execFileSync } from 'node:child_process';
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
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { isItem, releaseFile } from '#/lib/registry-release';

const docs = path.join(import.meta.dirname, '..');
const isLatest = process.env.INSTALL_LATEST === '1';
const shadcn = isLatest
  ? ['pnpm', 'dlx', 'shadcn@latest']
  : [path.join(docs, 'node_modules/.bin/shadcn')];
const root = run('git', ['rev-parse', '--show-toplevel'], docs).trim();
const fixture = path.join(root, 'tooling/install-fixture');
const work = mkdtempSync(path.join(tmpdir(), 'oakoss-install-'));
const served = path.join(work, 'served');
const app = path.join(work, 'app');

// The server answers while the steps run, so they run asynchronously.
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
  const file = path.join(served, path.normalize(pathname));
  if (!file.startsWith(served) || !existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(readFileSync(file));
});

try {
  const dir = `http://127.0.0.1:${String(await listen(server))}/r`;
  const items = buildRegistry(dir);
  cpSync(fixture, app, {
    filter: (source) =>
      !source.includes(`${path.sep}node_modules`) &&
      !(isLatest && source.endsWith('pnpm-lock.yaml')),
    recursive: true,
  });
  const install = ['pnpm', 'install', '--ignore-workspace'];
  if (!isLatest) install.push('--frozen-lockfile');
  // npm can fail for a moment; one retry, on the install alone.
  try {
    await step('install the fixture', install);
  } catch {
    await step('install the fixture, again', install);
  }
  await step('shadcn init', [...shadcn, 'init', `${dir}/base.json`, '--yes']);
  await step(`shadcn add ${String(items.length)} items`, [
    ...shadcn,
    'add',
    ...items.map((name) => `@oakoss/${name}`),
    '--yes',
  ]);
  await step('typecheck', ['pnpm', 'exec', 'tsc', '--noEmit']);
  await step('build', ['pnpm', 'exec', 'vite', 'build']);
} finally {
  server.close();
  if (process.env.KEEP_INSTALL === '1') {
    process.stdout.write(`Kept the installed app at ${app}\n`);
  } else {
    rmSync(work, { force: true, recursive: true });
  }
}

// `init` installs the base item, so it's left out of the items to add.
function buildRegistry(dir: string): string[] {
  const built = path.join(work, 'built');
  run(
    path.join(docs, 'node_modules/.bin/shadcn'),
    ['build', 'registry.json', '-c', root, '-o', built],
    root,
  );
  const out = path.join(served, 'r');
  mkdirSync(out, { recursive: true });
  for (const file of readdirSync(built)) {
    const json: unknown = JSON.parse(
      readFileSync(path.join(built, file), 'utf-8'),
    );
    writeFileSync(path.join(out, file), JSON.stringify(releaseFile(json, dir)));
  }
  const index: unknown = JSON.parse(
    readFileSync(path.join(root, 'packages/ui/registry.json'), 'utf-8'),
  );
  if (!isItem(index) || !Array.isArray(index.items)) {
    throw new Error('registry.json has no items');
  }
  return index.items
    .filter((item) => isItem(item) && item.type !== 'registry:base')
    .map((item) => (isItem(item) ? String(item.name) : ''));
}

function listen(target: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    target.once('error', reject);
    target.listen(0, '127.0.0.1', () => {
      const address = target.address();
      if (address === null || typeof address === 'string') {
        reject(new Error('the registry server has no port'));
        return;
      }
      resolve(address.port);
    });
  });
}

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: 'utf-8', stdio: 'pipe' });
}

// Shows a command's output only when it fails, as build-registry does.
function step(name: string, [command = '', ...args]: string[]): Promise<void> {
  process.stdout.write(`- ${name}\n`);
  const options = { cwd: app, encoding: 'utf-8', maxBuffer: 64 * 1024 ** 2 };
  return new Promise((resolve, reject) => {
    execFile(command, args, options, (error, stdout, stderr) => {
      if (error === null) {
        resolve();
        return;
      }
      process.stderr.write(`${stdout}\n${stderr}\n`);
      reject(new Error(`${name} failed`, { cause: error }));
    });
  });
}
