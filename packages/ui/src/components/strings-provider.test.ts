import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..');
const components = import.meta.dirname;

// The errors in an app file, beside only the components it imports, and in the
// provider.
function errorsIn(source: string): string[] {
  const app = path.join(components, 'app.tsx');
  const { config } = ts.readConfigFile(
    path.join(root, 'tsconfig.json'),
    (file) => ts.sys.readFile(file),
  );
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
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
    rootNames: [app],
  });
  return [app, path.join(components, 'strings-provider.tsx')]
    .flatMap((file) =>
      program.getSemanticDiagnostics(program.getSourceFile(file)),
    )
    .map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, '\n'),
    );
}

function interfacesIn(name: string) {
  const source = ts.createSourceFile(
    name,
    readFileSync(path.join(components, name), 'utf-8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const found: { members: (string | undefined)[]; name: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isInterfaceDeclaration(node)) {
      const members = node.members.map((member) => member.name?.getText());
      found.push({ members, name: node.name.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const provider = `import type { PartialStrings } from '#/components/strings-provider';`;
const dialog = `${provider}
  import '#/components/ui/overlays/dialog';`;

describe('an app’s strings', () => {
  // Dialog's button brings the groups of the components it uses.
  test('any part is enough, and satisfies asks for the rest', () => {
    const rest = `button: { pendingLabel: '' }, spinner: { label: '' }`;
    expect(
      errorsIn(`${dialog}
        export const none: PartialStrings = {};
        export const some: PartialStrings = { dialog: {} };
        export const all = { dialog: { closeLabel: '' }, ${rest} } satisfies OakossUiStrings;`),
    ).toEqual([]);
    expect(
      errorsIn(
        `${dialog} export const s = { dialog: {}, ${rest} } satisfies OakossUiStrings;`,
      ),
    ).toEqual([expect.stringContaining("'closeLabel' is missing")]);
    expect(
      errorsIn(
        `${dialog} export const s = { dialog: { closeLabel: '' } } satisfies OakossUiStrings;`,
      ),
    ).toEqual([expect.stringContaining('spinner, button')]);
  }, 30_000);

  test('a group with translated defaults isn’t asked for, but is checked', () => {
    const toast = `${provider} import '#/components/ui/feedback/toast/toast';`;
    const rest = `button: { pendingLabel: '' }, spinner: { label: '' }`;
    expect(
      errorsIn(
        `${toast} export const s = { ${rest} } satisfies OakossUiStrings;`,
      ),
    ).toEqual([]);
    expect(
      errorsIn(
        `${toast} export const s: PartialStrings = { toast: { closes: '' } };`,
      ),
    ).toEqual([expect.stringContaining("'closes' does not exist")]);
  }, 30_000);

  test('the provider alone typechecks', () => {
    expect(
      errorsIn(`${provider} export const s: PartialStrings = {};`),
    ).toEqual([]);
  }, 30_000);

  test('a mistyped name or a component not installed is an error', () => {
    expect(
      errorsIn(
        `${dialog} export const s: PartialStrings = { dialog: { close: '' } };`,
      ),
    ).toEqual([expect.stringContaining("'close' does not exist")]);
    expect(
      errorsIn(`${dialog} export const s: PartialStrings = { required: {} };`),
    ).toEqual([expect.stringContaining("'required' does not exist")]);
  }, 30_000);
});

// Two components with one group name would share its text, and TypeScript
// merges them silently when their types match.
test('interfaces only declare strings, each group once', () => {
  const found = readdirSync(components, { encoding: 'utf-8', recursive: true })
    .filter((name) => name.endsWith('.tsx'))
    .flatMap((name) => interfacesIn(name));
  expect(new Set(found.map(({ name }) => name))).toEqual(
    new Set(['OakossUiStrings']),
  );
  const groups = found.flatMap(({ members }) => members);
  expect(groups).toContain('dialog');
  expect(groups).toEqual([...new Set(groups)]);
});
