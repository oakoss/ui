import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';

import {
  emptyState,
  hasEveryWord,
  itemTextValue,
  tidySpaces,
} from '#/lib/collection';

test('a missing or blank empty label renders nothing', () => {
  expect(emptyState(undefined)).toBeUndefined();
  expect(emptyState('')).toBeUndefined();
  expect(emptyState(' '.repeat(3))).toBeUndefined();
});

test('an empty label renders it with the given classes', () => {
  expect(renderToStaticMarkup(emptyState('No results', 'py-6')?.())).toBe(
    '<div class="text-sm text-muted-foreground py-6">No results</div>',
  );
});

test('a textValue wins over the label', () => {
  expect(itemTextValue('Rename', 'Edit name')).toBe('Rename');
});

test('a blank textValue falls back to a text label', () => {
  expect(itemTextValue('', 'Copy')).toBe('Copy');
  expect(itemTextValue('  ', 'Copy')).toBe('Copy');
});

test('an interpolated label joins its parts', () => {
  expect(itemTextValue(undefined, ['Delete ', 3, ' files'])).toBe(
    'Delete 3 files',
  );
});

test('a label that is not all text has no text value', () => {
  expect(
    itemTextValue(undefined, ['Delete ', createElement('b', null, '3')]),
  ).toBeUndefined();
  expect(itemTextValue(undefined, createElement('span'))).toBeUndefined();
});

test('an empty or blank label has no text value', () => {
  expect(itemTextValue(undefined, [])).toBeUndefined();
  expect(itemTextValue(undefined, '')).toBeUndefined();
  expect(itemTextValue('', ' '.repeat(3))).toBeUndefined();
});

test('extra spaces are dropped', () => {
  expect(tidySpaces('  mary   s ')).toBe('mary s');
});

function isIn(text: string, word: string) {
  return text.toLowerCase().includes(word);
}

test.each([
  ['mary mit', true],
  [' smith  mary ', true],
  ['', true],
  ['mary jones', false],
])('"%s" against Mary Smith: %s', (input, isMatch) => {
  expect(hasEveryWord('Mary Smith', input, isIn)).toBe(isMatch);
});
