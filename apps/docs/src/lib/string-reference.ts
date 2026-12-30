import { readdirSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

import { type StringNote, stringNotes } from './string-notes';
import {
  defaultsOf,
  functionOf,
  groupMembers,
  paramsOf,
  parse,
  typeMembers,
} from './string-source';

const components = path.join(
  import.meta.dirname,
  '../../../../packages/ui/src/components',
);

// What each parameter holds when a function string's English is shown.
const samples: Record<string, unknown> = {
  column: 'Date',
  completed: 3,
  count: 12,
  date: 'March 14, 1902',
  direction: 'ascending',
  example: 'March 14, 1990',
  index: 2,
  limit: '10 MB',
  max: 20,
  name: 'census.pdf',
  page: 2,
  pageCount: 5,
  part: '1990',
  precision: 'month',
  slides: [4, 5, 6],
  step: 2,
  whole: 'March 14, 1990',
};

export type StringRow = {
  // Undefined where React Aria's translation, or another string, is the default.
  english: string | undefined;
  key: string;
  note: StringNote;
  params: string[];
};

type Group = {
  // Functions the defaults name instead of writing inline.
  helpers: string[];
  name: string;
  properties: { key: string; source: string }[];
  rows: StringRow[];
};

const cache: { groups?: Group[] } = {};

export function stringGroups(): Group[] {
  cache.groups ??= readGroups();
  return cache.groups;
}

/**
Every string group's rows, by group, from the components' own defaults.
*/
export function stringRows(group: string): StringRow[] {
  const found = stringGroups().find(({ name }) => name === group);
  if (!found) throw new Error(`no string group "${group}"`);
  return found.rows;
}

/**
The file an app copies and translates: every English default.
*/
export function stringsFile(): string {
  const groups = stringGroups().filter(
    ({ properties }) => properties.length > 0,
  );
  return [
    ...new Set(
      groups.flatMap(({ helpers }) => helpers.map((helper) => `${helper}\n`)),
    ),
    'export const fr = {',
    ...groups.map((group) => groupSource(group)),
    '} satisfies OakossUiStrings;',
  ].join('\n');
}

function evaluate(helpers: string[], source: string): Record<string, unknown> {
  const { outputText } = ts.transpileModule(
    `${helpers.join('\n')}\nresult = ${source};`,
    { compilerOptions: { target: ts.ScriptTarget.ESNext } },
  );
  const context: { result: Record<string, unknown> } = { result: {} };
  vm.runInNewContext(outputText, context);
  return context.result;
}

function groupSource({ name, properties, rows }: Group): string {
  const line = `  ${name}: { ${properties.map(({ source }) => source).join(', ')} },`;
  const hasTip = rows.some(({ note }) => note.tip !== undefined);
  if (!hasTip && line.length <= 80) return line;
  return [
    `  ${name}: {`,
    ...properties.flatMap(({ key, source }) => {
      const tip = rows.find((row) => row.key === key)?.note.tip;
      return [
        ...(tip === undefined ? [] : [`    // ${tip}`]),
        `    ${source.replaceAll('\n', '\n  ')},`,
      ];
    }),
    '  },',
  ].join('\n');
}

function noteOf(group: string, key: string): StringNote {
  const note = notesOf(group)[key];
  if (!note) throw new Error(`string-notes.ts has no ${group}.${key}`);
  return note;
}

function notesOf(group: string): Record<string, StringNote> {
  const notes: Record<string, Record<string, StringNote>> = stringNotes;
  return notes[group] ?? {};
}

function readGroup(file: ts.SourceFile, member: ts.PropertySignature): Group {
  const name = member.name.getText();
  try {
    return member.questionToken
      ? translatedGroup(file, name, member)
      : writtenGroup(file, name, member);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${name} strings in ${file.fileName}: ${reason}`, {
      cause: error,
    });
  }
}

function readGroups(): Group[] {
  return readdirSync(components, { encoding: 'utf-8', recursive: true })
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => parse(path.join(components, file)))
    .flatMap((file) =>
      groupMembers(file).map((member) => readGroup(file, member)),
    )
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

function sampled(key: string, value: unknown, params: string[]): string {
  const args = params.map((param) => {
    if (!Object.hasOwn(samples, param)) {
      throw new Error(
        `${key} takes "${param}", which string-reference.ts has no sample for`,
      );
    }
    return samples[param];
  });
  const english: unknown =
    typeof value === 'function' ? Reflect.apply(value, undefined, args) : value;
  if (typeof english !== 'string' || english.trim() === '') {
    throw new TypeError(`${key} gives no text`);
  }
  return english;
}

// An optional group's defaults are translated elsewhere, so only its type
// says what it holds.
function translatedGroup(
  file: ts.SourceFile,
  name: string,
  group: ts.PropertySignature,
): Group {
  const rows = typeMembers(file, group).map((member) => {
    const key = member.name.getText();
    const signature =
      member.type && ts.isFunctionTypeNode(member.type)
        ? member.type
        : undefined;
    return {
      english: undefined,
      key,
      note: noteOf(name, key),
      params: paramsOf(signature),
    };
  });
  return { helpers: [], name, properties: [], rows };
}

function writtenGroup(
  file: ts.SourceFile,
  name: string,
  member: ts.PropertySignature,
): Group {
  const defaults = defaultsOf(file, member);
  const properties = defaults.properties.map((property) => {
    if (!ts.isPropertyAssignment(property)) {
      throw new Error(`write ${property.getText()} as key: value`);
    }
    return {
      key: property.name.getText(),
      signature: functionOf(file, property.initializer),
      source: property.getText(),
    };
  });
  const helpers = properties
    .map(({ signature }) => signature)
    .filter(
      (signature) =>
        signature !== undefined && ts.isFunctionDeclaration(signature),
    )
    .map((helper) => helper.getText().replace(/^export /u, ''));
  const values = evaluate(helpers, defaults.getText());
  return {
    helpers,
    name,
    properties: properties.map(({ key, source }) => ({ key, source })),
    rows: properties.map(({ key, signature }) => {
      if (!signature && typeof values[key] === 'function') {
        throw new Error(`write ${key} as a plain function`);
      }
      const params = paramsOf(signature);
      return {
        english: sampled(key, values[key], params),
        key,
        note: noteOf(name, key),
        params,
      };
    }),
  };
}
