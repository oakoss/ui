import { chromium } from '@playwright/test';
// Installs every registry item into a fresh copy of tooling/install-fixture
// the way the installation page says, then typechecks and builds it, so an
// item that ships a broken file or misses a dependency fails here. The
// registry is this tree's, served from 127.0.0.1. KEEP_INSTALL=1 keeps the
// app for a look afterwards. INSTALL_LATEST=1, the weekly run, uses
// shadcn@latest and drops the fixture's lockfile, as a new app gets them.
// See docs/research/0013-code-layout-and-strings.md.
import { execFile, execFileSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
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

// Serves the registry under /r/ and, once built, the app at /. It answers
// while the steps run, so they run asynchronously.
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
  const page = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const file = path.join(served, path.normalize(page));
  if (!file.startsWith(served) || !existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': types[path.extname(file)] ?? '' });
  response.end(readFileSync(file));
});

const types: Partial<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

// Docs demos the smoke page renders: a field with Form, overlays, a toast,
// a data table and a chart, as a visitor copies them.
const demos = [
  'chart-demo',
  'combobox-demo',
  'data-table-demo',
  'date-picker-demo',
  'dialog-demo',
  'form-demo',
  'select-demo',
  'text-field-demo',
  'toast-demo',
];

try {
  const origin = `http://127.0.0.1:${String(await listen(server))}`;
  const dir = `${origin}/r`;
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
  writeSmoke();
  await step('typecheck', ['pnpm', 'exec', 'tsc', '--noEmit']);
  await step('build', ['pnpm', 'exec', 'vite', 'build']);
  reportSizes();
  cpSync(path.join(app, 'dist'), served, { recursive: true });
  await checkRender(`${origin}/`);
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

// Every demo renders without an error, and a toast shows, which crosses the
// toast store's module from the demo to the Toaster.
async function checkRender(url: string) {
  process.stdout.write('- render\n');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => {
      errors.push(error.message);
    });
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(url);
    const counts = await Promise.all(
      demos.map((demo) => page.locator(`[data-demo="${demo}"] *`).count()),
    );
    for (const [index, demo] of demos.entries()) {
      if (counts[index] === 0) errors.push(`${demo} rendered nothing`);
    }
    if (errors.length > 0) throw new Error(errors.join('\n'));
    await page
      .locator('[data-demo="toast-demo"]')
      .getByRole('button', { name: 'Save' })
      .click();
    await page.getByText('Changes saved').waitFor({ timeout: 5000 });
    if (errors.length > 0) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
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

// The smoke page's built assets, in CI's job summary, to see what a change
// does to an app's bundle. No size fails the run.
function reportSizes() {
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary === undefined || summary === '') return;
  const assets = path.join(app, 'dist/assets');
  const rows = readdirSync(assets).map((file) => {
    const kb = (statSync(path.join(assets, file)).size / 1024).toFixed(1);
    return `| ${file} | ${kb} KB |`;
  });
  appendFileSync(
    summary,
    [
      '### Smoke page assets',
      '',
      '| File | Size |',
      '| --- | --- |',
      ...rows,
      '',
    ].join('\n'),
  );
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

// Copies the demos in with the app's import paths, and a page that renders
// each in its own section beside a Toaster.
function writeSmoke() {
  const target = path.join(app, 'src/demos');
  mkdirSync(target, { recursive: true });
  const parts = demos.map((demo) => {
    const source = readFileSync(
      path.join(docs, 'src/components/demos', `${demo}.tsx`),
      'utf-8',
    );
    writeFileSync(
      path.join(target, `${demo}.tsx`),
      source.replaceAll("'@oakoss/ui/", "'@/"),
    );
    const name = /export function (\w+)/u.exec(source)?.[1];
    if (name === undefined) throw new Error(`${demo} exports no component`);
    return { demo, name };
  });
  const smoke = [
    "import { Toaster } from '@/components/ui/feedback/toast/toast';",
    ...parts.map(
      ({ demo, name }) => `import { ${name} } from './demos/${demo}';`,
    ),
    '',
    'export function Smoke() {',
    '  return (',
    '    <main>',
    ...parts.map(
      ({ demo, name }) =>
        `      <section data-demo="${demo}"><${name} /></section>`,
    ),
    '      <Toaster />',
    '    </main>',
    '  );',
    '}',
    '',
  ];
  writeFileSync(path.join(app, 'src/smoke.tsx'), smoke.join('\n'));
}
