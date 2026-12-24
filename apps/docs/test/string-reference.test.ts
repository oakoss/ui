import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { stringNotes } from '#/lib/string-notes';
import { stringGroups, stringRows, stringsFile } from '#/lib/string-reference';

const english = (group: string, key: string) =>
  stringRows(group).find((row) => row.key === key);

const root = path.join(import.meta.dirname, '../../..');

// The errors in the file, as an app that installed every component has it.
function errorsIn(source: string): string[] {
  const ui = path.join(root, 'packages/ui');
  const app = path.join(ui, 'src/app-strings.ts');
  const { config } = ts.readConfigFile(path.join(ui, 'tsconfig.json'), (file) =>
    ts.sys.readFile(file),
  );
  const { fileNames, options } = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    ui,
  );
  const host = ts.createCompilerHost(options);
  const program = ts.createProgram({
    host: {
      ...host,
      fileExists: (file) => file === app || host.fileExists(file),
      getSourceFile: (file, ...rest) =>
        file === app
          ? ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
          : host.getSourceFile(file, ...rest),
    },
    options: { ...options, noEmit: true },
    rootNames: [app, ...fileNames],
  });
  return program
    .getSemanticDiagnostics(program.getSourceFile(app))
    .map(({ length = 0, messageText, start = 0 }) => {
      const message = ts.flattenDiagnosticMessageText(messageText, '\n');
      return `${source.slice(start, start + length)}: ${message}`;
    });
}

describe('string reference', () => {
  it('reads every string a note describes', () => {
    const read = stringGroups().map(({ name, rows }) => [
      name,
      new Set(rows.map(({ key }) => key)),
    ]);
    const described = Object.entries(stringNotes).map(([name, notes]) => [
      name,
      new Set(Object.keys(notes)),
    ]);
    expect(Object.fromEntries(read)).toEqual(Object.fromEntries(described));
  });

  it('shows what each kind of default says', () => {
    expect(english('dataTable', 'selected')).toMatchObject({
      english: '12 rows selected',
      params: ['count'],
    });
    // A function named rather than inline, from the same file and another.
    expect(english('carousel', 'showing')?.english).toBe('Slides 4 to 6 of 12');
    expect(english('dataTablePagination', 'pageLabel')?.english).toBe(
      'Page 2 of 5',
    );
    expect(english('toast', 'region')).toMatchObject({
      english: undefined,
      params: ['count'],
    });
  });

  // A helper it leaves out, or a string it misses, is an error here.
  it('gives a file to copy that typechecks', () => {
    expect(errorsIn(stringsFile())).toEqual([]);
    expect(errorsIn(stringsFile().replace(/^function/mu, '// '))).not.toEqual(
      [],
    );
  }, 60_000);

  it('writes each row into the page', () => {
    const page = readFileSync(
      path.join(root, 'apps/docs/dist/client/docs/guides/strings.md'),
      'utf-8',
    );
    expect(page).toMatch(
      /\| `selected\(count\)` +\| 12 rows selected +\| Screen reader only +\|/u,
    );
  });

  it('has a table for every group on the Strings page', () => {
    const page = readFileSync(
      path.join(root, 'apps/docs/content/docs/guides/strings.mdx'),
      'utf-8',
    );
    const tables = page
      .matchAll(/<StringTable group="(?<group>\w+)"/gu)
      .map(({ groups }) => groups?.group);
    expect(new Set(tables)).toEqual(new Set(Object.keys(stringNotes)));
  });
});
