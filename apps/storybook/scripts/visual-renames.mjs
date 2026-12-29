// @ts-check
// Pairs a Visual run's new and deleted screenshots by story, for a PR that
// moves stories to another file or title. Prints how many pairs are
// byte-identical, and copies each pair that differs, and each image it can't
// pair, to <dir>/renamed for review.
//
// Usage, from the repository root:
//   node apps/storybook/scripts/visual-renames.mjs <visual-changes dir> <base sha>
// The head is the checkout; the base is the commit main's capture came from.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { storyNameFromExport, toId } from 'storybook/internal/csf';
import ts from 'typescript';

/**
The stories map an image name to its component and export. A project,
component and export with exactly one new and one deleted image is a rename;
every other image is unpaired.
@param {readonly string[]} added project-relative paths under new/
@param {readonly string[]} deleted project-relative paths under deleted/
@param {Readonly<Record<string, string>>} headStories
@param {Readonly<Record<string, string>>} baseStories
@returns {{ pairs: { file: string, old: string }[], unpaired: string[] }}
*/
export function pair(added, deleted, headStories, baseStories) {
  /**
  @type {Map<string, { news: string[], olds: string[] }>}
  */
  const groups = new Map();
  /**
  @type {string[]}
  */
  const unpaired = [];
  const sides = [
    { folder: 'new', images: added, names: headStories },
    { folder: 'deleted', images: deleted, names: baseStories },
  ];
  for (const side of sides) {
    for (const file of side.images) {
      const story = side.names[path.basename(file, '.png')];
      if (story === undefined) {
        unpaired.push(`${side.folder}/${file}`);
        continue;
      }
      const key = `${path.dirname(file)}/${story}`;
      const group = groups.get(key) ?? { news: [], olds: [] };
      (side.folder === 'new' ? group.news : group.olds).push(file);
      groups.set(key, group);
    }
  }
  /**
  @type {{ file: string, old: string }[]}
  */
  const pairs = [];
  for (const { news, olds } of groups.values()) {
    const [file] = news;
    const [old] = olds;
    if (
      file !== undefined &&
      old !== undefined &&
      news.length + olds.length === 2
    ) {
      pairs.push({ file, old });
      continue;
    }
    unpaired.push(
      ...news.map((each) => `new/${each}`),
      ...olds.map((each) => `deleted/${each}`),
    );
  }
  return { pairs, unpaired };
}

/**
A story file's image names, each to its component and export; a component is
the title's first two segments, which a regroup keeps.
@param {string} text
@param {string} file named in the error when the meta title isn't a literal
@returns {Record<string, string>}
*/
export function storyImages(text, file) {
  const { names, title } = stories(text);
  if (title === undefined) {
    throw new Error(`${file} has no literal meta title`);
  }
  const component = title.split('/').slice(0, 2).join('/');
  return Object.fromEntries(
    names.map((name) => [imageName(title, name), `${component}/${name}`]),
  );
}

/**
@param {string} from
@param {string} to
*/
function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

/**
@param {string} root
@returns {string[]}
*/
function filesIn(root) {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { encoding: 'utf-8', recursive: true })
    .filter((file) => fs.statSync(path.join(root, file)).isFile());
}

/**
@param {readonly string[]} args
@returns {string}
*/
function git(args) {
  return execFileSync('git', args, { encoding: 'utf-8' });
}

/**
The screenshot name Vitest gives a story: its Storybook id, sanitized as
toMatchScreenshot sanitizes the name it's passed.
@param {string} title
@param {string} name the story's export name
@returns {string}
*/
function imageName(title, name) {
  return toId(title, storyNameFromExport(name))
    .replaceAll(/\s+/gu, '-')
    .replaceAll(/[^\w-]+/gu, '')
    .replaceAll(/-{2,}/gu, '-');
}

/**
@param {string} dir
@param {string} base
*/
function main(dir, base) {
  if (!fs.existsSync(dir)) throw new Error(`no such directory: ${dir}`);
  const { pairs, unpaired } = pair(
    filesIn(path.join(dir, 'new')),
    filesIn(path.join(dir, 'deleted')),
    storiesAt('HEAD'),
    storiesAt(base),
  );
  let identical = 0;
  /**
  @type {string[]}
  */
  const changed = [];
  for (const { file, old } of pairs) {
    const image = fs.readFileSync(path.join(dir, 'new', file));
    if (image.equals(fs.readFileSync(path.join(dir, 'deleted', old)))) {
      identical += 1;
      continue;
    }
    const name = file.replace(/\.png$/u, '');
    copy(
      path.join(dir, 'new', file),
      path.join(dir, 'renamed', `${name}.pr.png`),
    );
    copy(
      path.join(dir, 'deleted', old),
      path.join(dir, 'renamed', `${name}.main.png`),
    );
    changed.push(`changed: ${file} (was ${old})`);
  }
  for (const file of unpaired) {
    copy(path.join(dir, file), path.join(dir, 'renamed', file));
  }
  const summary = `${String(identical)} renamed and identical, ${String(changed.length)} renamed and changed, ${String(unpaired.length)} unpaired`;
  process.stdout.write(
    `${[summary, ...changed, ...unpaired.map((file) => `unpaired: ${file}`)].join('\n')}\n`,
  );
  if (process.env.GITHUB_OUTPUT !== undefined) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `renames=${summary}\n`);
  }
}

/**
A story file's meta title and its exported constants, which are its
stories.
@param {string} text
@returns {{ names: string[], title: string | undefined }}
*/
function stories(text) {
  const source = ts.createSourceFile('story.tsx', text, ts.ScriptTarget.Latest);
  /**
  @type {string[]}
  */
  const names = [];
  /**
  @type {string | undefined}
  */
  let title;
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    let isExported = false;
    const modifiers = ts.getModifiers(statement) ?? [];
    for (const modifier of modifiers) {
      if (modifier.kind === ts.SyntaxKind.ExportKeyword) isExported = true;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      if (isExported) names.push(declaration.name.text);
      if (declaration.name.text !== 'meta') continue;
      let value = declaration.initializer;
      // preview.meta({ … }), or a base capture's { … } satisfies Meta.
      if (value !== undefined && ts.isCallExpression(value)) {
        [value] = value.arguments;
      } else if (value !== undefined && ts.isSatisfiesExpression(value)) {
        value = value.expression;
      }
      if (value === undefined || !ts.isObjectLiteralExpression(value)) continue;
      for (const property of value.properties) {
        if (
          ts.isPropertyAssignment(property) &&
          ts.isIdentifier(property.name) &&
          property.name.text === 'title' &&
          ts.isStringLiteral(property.initializer)
        ) {
          title = property.initializer.text;
        }
      }
    }
  }
  return { names, title };
}

/**
@param {string} ref
@returns {Record<string, string>}
*/
function storiesAt(ref) {
  const files = git(['ls-tree', '-r', '--name-only', ref, 'apps/storybook/src'])
    .split('\n')
    .filter((file) => file.endsWith('.stories.tsx'));
  /**
  @type {Record<string, string>}
  */
  const images = {};
  for (const file of files) {
    const spec = `${ref}:${file}`;
    Object.assign(images, storyImages(git(['show', spec]), spec));
  }
  return images;
}

if (fs.realpathSync(process.argv[1] ?? '.') === import.meta.filename) {
  try {
    const [dir, base] = process.argv.slice(2);
    if (dir === undefined || base === undefined) {
      throw new Error(
        'usage: visual-renames.mjs <visual-changes dir> <base sha>',
      );
    }
    main(dir, base);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stdout.write(`::warning title=Visual renames::${message}\n`);
    process.exitCode = 1;
  }
}
