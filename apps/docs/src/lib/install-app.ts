import { chromium, type Page } from '@playwright/test';
// Helpers for test-install.ts: serving the registry and the built app,
// running an app's commands, and checking the page it renders.
import { execFile } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import path from 'node:path';

import { isItem } from '#/lib/registry-release';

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

// Every demo renders without an error; a toast shows, which crosses the
// toast store's module from the demo to the Toaster; and an empty submit
// shows the form's missing-value error and focuses its field, which Form and
// the fields share through their own modules.
export async function checkRender(url: string) {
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
    await checkToast(page);
    await checkForm(page);
    if (errors.length > 0) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
}

// The registry's items, but the base, which `init` installs.
export function itemNames(registryJson: string): string[] {
  const index: unknown = JSON.parse(registryJson);
  if (!isItem(index) || !Array.isArray(index.items)) {
    throw new Error('registry.json has no items');
  }
  return index.items
    .filter((item) => isItem(item) && item.type !== 'registry:base')
    .map((item) => (isItem(item) ? String(item.name) : ''));
}

export function listen(target: Server): Promise<number> {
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

// A built app's assets, in CI's job summary, to see what a change does to an
// app's bundle. No size fails the run.
export function reportSizes(app: string, title: string) {
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary === undefined || summary === '') return;
  const assets = path.join(app, 'dist/assets');
  const rows = readdirSync(assets).map((file) => {
    const kb = (statSync(path.join(assets, file)).size / 1024).toFixed(1);
    return `| ${file} | ${kb} KB |`;
  });
  const table = [`### ${title}`, '', '| File | Size |', '| --- | --- |'];
  appendFileSync(summary, [...table, ...rows, ''].join('\n'));
}

// Serves `dir`; a path ending in a slash gets its index.html. It answers
// while an app's commands run, so they run asynchronously.
export function serve(dir: string): Server {
  return createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
    const page = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const file = path.join(dir, path.normalize(page));
    if (!file.startsWith(dir) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'content-type': types[path.extname(file)] ?? '',
    });
    response.end(readFileSync(file));
  });
}

// Shows a command's output only when it fails, as build-registry does. Its
// stdin is closed, so a prompt (shadcn's overwrite question) takes its
// default, as without a terminal.
export function step(
  app: string,
  name: string,
  [command = '', ...args]: string[],
): Promise<void> {
  process.stdout.write(`- ${name}\n`);
  const options = { cwd: app, encoding: 'utf-8', maxBuffer: 64 * 1024 ** 2 };
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, options, (error, stdout, stderr) => {
      if (error === null) {
        resolve();
        return;
      }
      process.stderr.write(`${stdout}\n${stderr}\n`);
      reject(new Error(`${name} failed`, { cause: error }));
    });
    child.stdin?.end();
  });
}

// Copies the demos in with the app's import paths, and a page that renders
// each in its own section beside a Toaster.
export function writeSmoke(app: string, docs: string) {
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

async function checkForm(page: Page) {
  const form = page.locator('[data-demo="form-demo"]');
  await form.getByRole('button', { name: 'Save' }).click();
  await form.getByText('Enter your name.').waitFor({ timeout: 5000 });
  // Form moves focus a frame after the error shows.
  const name = await form
    .getByRole('textbox', { name: /^Name/u })
    .elementHandle();
  try {
    await page.waitForFunction(
      (input) => input === document.activeElement,
      name,
      { timeout: 5000 },
    );
  } catch (error) {
    throw new Error('an empty submit left focus off the Name field', {
      cause: error,
    });
  }
  await form.getByRole('button', { name: 'Reset' }).click();
  await form
    .getByText('Enter your name.')
    .waitFor({ state: 'detached', timeout: 5000 });
}

async function checkToast(page: Page) {
  await page
    .locator('[data-demo="toast-demo"]')
    .getByRole('button', { name: 'Save' })
    .click();
  await page.getByText('Changes saved').waitFor({ timeout: 5000 });
}
