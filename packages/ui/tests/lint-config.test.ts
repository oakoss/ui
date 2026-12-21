import { ESLint } from 'eslint';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import config from '../oxlint.config';

const root = path.join(import.meta.dirname, '..');

// The real config, minus type information: fixtures aren't in the tsconfig,
// and only no-restricted-syntax is under test.
const eslint = new ESLint({
  cwd: root,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
  },
  ruleFilter: ({ ruleId }) => ruleId === 'no-restricted-syntax',
});

// Lints source as if it lived at `file`; returns where user-facing text was
// flagged, and throws on any other message so a parse failure can't pass.
async function textHits(source: string, file: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, {
    filePath: path.join(root, file),
  });
  const messages = result?.messages ?? [];
  const other = messages.filter(
    ({ message }) => !message.startsWith('Make user-facing text'),
  );
  if (other.length > 0) throw new Error(JSON.stringify(other));
  return messages.map(
    ({ column, line }) => `${String(line)}:${String(column)}`,
  );
}

const component = 'src/components/ui/inputs/fixture.tsx';

const wrap = (jsx: string) =>
  `export function Fixture() {\n  return ${jsx};\n}\n`;

const oxlint = path.join(
  path.dirname(createRequire(import.meta.url).resolve('oxlint/package.json')),
  'bin/oxlint',
);

const directory = mkdtempSync(path.join(tmpdir(), 'oxlint-config-'));
afterAll(() => {
  rmSync(directory, { force: true, recursive: true });
});

// Runs the package's real config on a file at `filePath`; returns the classes
// shadcn/no-arbitrary-values reports.
function arbitraryValues(filePath: string, classes: string[]): string[] {
  const file = path.join(directory, filePath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(path.join(directory, '.oxlintrc.json'), JSON.stringify(config));
  writeFileSync(
    file,
    `export function Fixture() {\n  return <div className=${JSON.stringify(classes.join(' '))} />;\n}\n`,
  );
  // oxlint exits nonzero when it reports, so read stdout either way.
  const run = spawnSync(
    oxlint,
    ['-c', path.join(directory, '.oxlintrc.json'), '-f', 'json', file],
    { encoding: 'utf-8' },
  );
  const report: unknown = parseJson(run.stdout);
  if (!isReport(report)) {
    throw new Error(
      `oxlint gave no report (status ${String(run.status)}): ${run.stderr}${String(run.error ?? '')}`,
    );
  }
  return report.diagnostics
    .filter(({ code }) => code === 'shadcn(no-arbitrary-values)')
    .flatMap(({ message }) => /^"([^"]+)"/u.exec(message)?.[1] ?? []);
}

function isReport(
  value: unknown,
): value is { diagnostics: { code: string; message: string }[] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'diagnostics' in value &&
    Array.isArray(value.diagnostics)
  );
}

function parseJson(text: string | undefined): unknown {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return undefined;
  }
}

describe('eslint: user-facing text', () => {
  // Loading the config and its plugins takes seconds on a cold CI runner; pay
  // for it once here rather than in whichever case runs first.
  beforeAll(async () => {
    await eslint.lintText('', { filePath: path.join(root, component) });
  }, 60_000);

  test.each([
    ['JSX text', '<span>Loading</span>'],
    ['a string child', "<span>{'Loading'}</span>"],
    ['a template child', '<span>{`Loading`}</span>'],
    ['aria-label', '<button aria-label="Close" />'],
    ['an aria-label expression', "<button aria-label={'Close'} />"],
    ['placeholder', '<input placeholder="Search" />'],
    ['title', '<span title="More" />'],
    ['alt', '<img alt="Logo" />'],
    ['a fallback label', "<button aria-label={label ?? 'Close'} />"],
    ['a conditional label', "<button aria-label={open ? 'Close' : label} />"],
    ['a conditional child', "<span>{open ? label : 'Open'}</span>"],
    ['a conditional child consequent', "<span>{open ? 'Open' : label}</span>"],
    [
      'a conditional label alternate',
      "<button aria-label={open ? label : 'Close'} />",
    ],
    ['a logical child', "<span>{invalid && 'Required'}</span>"],
    ['a string child in a fragment', "<>{'Loading'}</>"],
    // oxlint-disable-next-line no-template-curly-in-string -- fixture source text
    ['a template with words', '<span>{`${count} items`}</span>'],
    ['a spread label', "<button {...{ 'aria-label': 'Close' }} />"],
  ])('flags %s in a component', async (_, jsx) => {
    expect(await textHits(wrap(jsx), component)).toHaveLength(1);
  });

  test('allows text that comes from props, and non-text values', async () => {
    const source = [
      "export function Fixture({ label = 'Pending' }: { label?: string }) {",
      '  return (',
      '    <span aria-label={label} className="text-sm" data-slot="x" title={label}>',
      // oxlint-disable-next-line no-template-curly-in-string -- fixture source text
      "      {label} * 42 {required ? '*' : null} {`${a}${b}`}",
      "      {state === 'open' ? a : b}",
      '      <img alt="" />',
      '    </span>',
      '  );',
      '}',
      '',
    ].join('\n');
    expect(await textHits(source, component)).toEqual([]);
  });

  test('applies to component files only', async () => {
    const source = wrap('<span>Loading</span>');
    expect(await textHits(source, component)).toHaveLength(1);
    expect(
      await textHits(source, 'src/components/ui/inputs/fixture.test.tsx'),
    ).toEqual([]);
    expect(await textHits(source, 'src/lib/fixture.tsx')).toEqual([]);
  });
});

// @shadcn/lint doesn't document how allow patterns match, so pin it.
describe('oxlint: arbitrary values', () => {
  test('button may set its variables to named theme colors and its neutral hover', () => {
    expect(
      arbitraryValues('src/components/ui/inputs/button.tsx', [
        '[--btn-bg:var(--color-primary)]',
        '[--btn-fg:var(--color-primary-foreground)]',
        'gap-[inherit]',
        'gap-[13px]',
        '[--btn-hover:color-mix(in_oklab,var(--color-foreground)_90%,transparent)]',
        '[--btn-hover:color-mix(in_oklab,var(--color-foreground)_50%,transparent)]',
        '[--btn-bg:var(--color-primary,#ff0000)]',
        '[--btn-bg:#ff0000]',
        '[--btn-bg:var(--color-nope)]',
        '[--btn-bg:var(--spacing-control)]',
        '[--primary:var(--color-destructive)]',
        'p-[13px]',
      ]),
    ).toEqual([
      'gap-[13px]',
      '[--btn-hover:color-mix(in_oklab,var(--color-foreground)_50%,transparent)]',
      '[--btn-bg:var(--color-primary,#ff0000)]',
      '[--btn-bg:#ff0000]',
      '[--btn-bg:var(--color-nope)]',
      '[--btn-bg:var(--spacing-control)]',
      '[--primary:var(--color-destructive)]',
      'p-[13px]',
    ]);
  });

  test("other components can't set button variables", () => {
    expect(
      arbitraryValues('src/components/ui/display/badge.tsx', [
        '[--btn-bg:var(--color-primary)]',
      ]),
    ).toEqual(['[--btn-bg:var(--color-primary)]']);
  });
});
