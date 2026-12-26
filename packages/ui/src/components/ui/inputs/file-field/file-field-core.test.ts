import { describe, expect, test } from 'vitest';

import {
  formatSize,
  isAccepted,
  pickerTypes,
  sortFiles,
} from './file-field-core';

function file(name: string, type = '', size = 10) {
  return new File([new Uint8Array(size)], name, { type });
}

describe('isAccepted', () => {
  test('matches an extension by name, whatever its case or MIME type', () => {
    expect(isAccepted(file('Family.GED'), ['.ged'])).toBe(true);
    expect(isAccepted(file('notes.txt', 'text/plain'), ['.ged'])).toBe(false);
  });

  test('matches a MIME type exactly, or by its first half', () => {
    const png = file('scan.png', 'image/png');
    expect(isAccepted(png, ['image/*'])).toBe(true);
    expect(isAccepted(png, ['image/png'])).toBe(true);
    expect(isAccepted(png, ['image/jpeg', 'imag/*'])).toBe(false);
  });

  test('takes anything when no type is listed', () => {
    expect(isAccepted(file('notes'), undefined)).toBe(true);
    expect(isAccepted(file('notes'), [])).toBe(true);
    expect(isAccepted(file('notes'), ['*/*'])).toBe(true);
  });
});

test('the picker gets the generic type only beside an extension', () => {
  const generic = 'application/octet-stream';
  expect(pickerTypes(['.ged', 'image/*'])).toContain(generic);
  expect(pickerTypes(['.ged', '.pdf'])).toContain(generic);
  expect(pickerTypes(['.ged'])).toEqual(['.ged']);
  expect(pickerTypes(['image/*', 'application/pdf'])).not.toContain(generic);
});

test('each refused file has its reason, and the others are kept', () => {
  const picked = {
    files: [
      file('a.png', 'image/png'),
      file('notes.txt', 'text/plain'),
      file('big.png', 'image/png', 101),
      file('b.png', 'image/png'),
      file('c.png', 'image/png'),
    ],
    folders: ['Album'],
  };
  const limits = {
    acceptedFileTypes: ['image/*'],
    maxFiles: 2,
    maxFileSize: 100,
  };
  const { accepted, refused } = sortFiles(picked, 2, limits);
  expect(accepted.map(({ name }) => name)).toEqual(['a.png', 'b.png']);
  expect(refused).toEqual([
    { name: 'Album', reason: 'type' },
    { name: 'notes.txt', reason: 'type' },
    { name: 'big.png', reason: 'size' },
    { name: 'c.png', reason: 'count' },
  ]);
});

test('sizes count in thousands, in the locale', () => {
  expect(formatSize(0, 'en-US')).toBe('0 bytes');
  expect(formatSize(77_744, 'en-US')).toBe('78 kB');
  expect(formatSize(2_450_000, 'en-US')).toBe('2.5 MB');
  expect(formatSize(2_450_000, 'de-DE')).toBe('2,5 MB');
  expect(formatSize(5e12, 'en-US')).toBe('5,000 GB');
});
