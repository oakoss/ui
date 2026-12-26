import { spyOn } from 'storybook/test';

import { part } from '#/helpers/parts';

const pixel =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGD4DwACiAGAbVCkZQAAAABJRU5ErkJggg==';

export const broken = new File(['not a photo'], 'courthouse.heic', {
  type: 'image/heic',
});

export const photo = new File(
  [Uint8Array.from(atob(pixel), (char) => char.codePointAt(0) ?? 0)],
  'thomas-bell.png',
  { type: 'image/png' },
);

export const tree = new File(['0 HEAD'], 'bell-family.ged');

// A drop onto the field, through the events a real one sends.
export function dropFiles(files: File[]) {
  const zone = part('file-field-drop-zone');
  const { left, top } = zone.getBoundingClientRect();
  const dataTransfer = transferOf(files);
  // A scripted drag allows nothing, and its files have no entry on disk.
  spyOn(DataTransferItem.prototype, 'webkitGetAsEntry').mockReturnValue(
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React Aria reads only these
    { isDirectory: false, isFile: true } as FileSystemEntry,
  );
  Object.defineProperty(dataTransfer, 'effectAllowed', { value: 'copy' });
  for (const type of ['dragenter', 'dragover', 'drop']) {
    zone.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: left + 5,
        clientY: top + 5,
        dataTransfer,
      }),
    );
  }
}

// What the browser's picker does once files are chosen in it.
export function pickFiles(...files: File[]) {
  const input = document.querySelector<HTMLInputElement>(
    '[data-slot=file-field] input[type=file]:not([name])',
  );
  if (!input) throw new Error('No picker');
  input.files = transferOf(files).files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function transferOf(files: File[]) {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  return transfer;
}
