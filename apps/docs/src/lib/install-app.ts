import { chromium, type Page } from '@playwright/test';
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

import { isItem, packageVersion } from '#/lib/registry-release';

const types: Partial<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

// Docs demos the smoke page renders, as a visitor copies them.
const demos = [
  'chart-demo',
  'combobox-demo',
  'data-table-demo',
  'data-table-filters',
  'date-picker-demo',
  'dialog-demo',
  'drawer-demo',
  'form-demo',
  'form-server-errors',
  'select-demo',
  'text-field-demo',
  'toast-demo',
];

// The pinned React packages and their types, checked after shadcn add, which
// installs dependencies too.
export function checkReact(app: string, version: string) {
  const minor = `${version.split('.').slice(0, 2).join('.')}.`;
  const expected = [
    ['react', version],
    ['react-dom', version],
    ['@types/react', minor],
    ['@types/react-dom', minor],
  ];
  for (const [name = '', want = ''] of expected) {
    const file = path.join(app, 'node_modules', name, 'package.json');
    const installed = packageVersion(readFileSync(file, 'utf-8'));
    const isPinned = want.endsWith('.')
      ? installed.startsWith(want)
      : installed === want;
    if (!isPinned) {
      throw new Error(`the app has ${name} ${installed}, not ${want}`);
    }
  }
}

// The toast and Form checks cross modules: the toast store from demo to
// Toaster, and Form's error timing, focus and pending state to its fields
// and Button.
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

// The registry's items except the base, which `init` installs.
export function itemNames(registryJson: string): string[] {
  const index: unknown = JSON.parse(registryJson);
  if (!isItem(index) || !Array.isArray(index.items)) {
    throw new Error('registry.json has no items');
  }
  const names: string[] = [];
  for (const item of index.items) {
    if (!isItem(item) || typeof item.name !== 'string' || item.name === '') {
      throw new Error('registry.json has an item with no name');
    }
    if (item.type !== 'registry:base') names.push(item.name);
  }
  // shadcn add with no names exits 0 having installed nothing.
  if (names.length === 0) throw new Error('registry.json has no items to add');
  return names;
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

// The exact version INSTALL_REACT names, or the floor of packages/ui's react
// peer range for "floor", so the test follows the range as it changes.
export function pinnedReact(root: string, value: string): string | undefined {
  if (value === '') return undefined;
  if (value !== 'floor') {
    if (!/^\d+\.\d+\.\d+$/u.test(value)) {
      throw new Error(`INSTALL_REACT is "floor" or a version, not ${value}`);
    }
    return value;
  }
  const manifest: unknown = JSON.parse(
    readFileSync(path.join(root, 'packages/ui/package.json'), 'utf-8'),
  );
  const peers = isItem(manifest) ? manifest.peerDependencies : undefined;
  const range = String(isItem(peers) ? peers.react : undefined);
  const floor = /^\^(\d+\.\d+\.\d+)$/u.exec(range)?.[1];
  if (floor === undefined) throw new Error(`no floor in react ${range}`);
  return floor;
}

// React and its types at the same minor, so the typecheck tests the floor too.
export function reactPins(version: string): string[] {
  const types = `~${version.split('.').slice(0, 2).join('.')}`;
  return [
    `react@${version}`,
    `react-dom@${version}`,
    `@types/react@${types}`,
    `@types/react-dom@${types}`,
  ];
}

// No size fails the run.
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

// It answers while an app's commands run, so `step` runs them asynchronously.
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

// Stdin is closed, so a prompt (shadcn's overwrite question) takes its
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
  if ((await form.getByText('Enter your name.').count()) > 0) {
    throw new Error('the form showed its error before a submit');
  }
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
  await checkPending(page);
}

// The demo's submit button shows pending until its delayed request answers.
async function checkPending(page: Page) {
  const form = page.locator('[data-demo="form-server-errors"]');
  await form.getByRole('textbox', { name: /^Username/u }).fill('ada');
  const submit = form.getByRole('button', { name: 'Sign up' });
  await submit.click();
  const pending = form.locator('button[data-pending]');
  await pending.waitFor({ timeout: 5000 });
  await pending.waitFor({ state: 'detached', timeout: 5000 });
  if ((await form.getByText('That username is taken.').count()) === 0) {
    throw new Error('the submit stopped pending before the server answered');
  }
}

async function checkToast(page: Page) {
  await page
    .locator('[data-demo="toast-demo"]')
    .getByRole('button', { name: 'Save' })
    .click();
  // The Toaster's live region repeats the title with its description.
  await page
    .getByText('Changes saved', { exact: true })
    .waitFor({ timeout: 5000 });
}
