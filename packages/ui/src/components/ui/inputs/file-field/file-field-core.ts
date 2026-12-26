import type { DropZoneProps } from 'react-aria-components';

export type Limits = {
  acceptedFileTypes: readonly string[] | undefined;
  maxFiles: number;
  maxFileSize: number;
};

export type Picked = { files: File[]; folders: string[] };

export type RefusedFile = { name: string; reason: 'count' | 'size' | 'type' };

type DropItems = Parameters<NonNullable<DropZoneProps['onDrop']>>[0]['items'];

const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

// Decimal, as Finder, iOS and Android count.
export function formatSize(bytes: number, locale: string): string {
  const digits = Math.log10(Math.max(bytes, 1));
  const power = Math.min(Math.floor(digits / 3), units.length - 1);
  const unit = units[power] ?? 'byte';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: power > 1 ? 1 : 0,
    style: 'unit',
    unit,
    unitDisplay: unit === 'byte' ? 'long' : 'short',
  }).format(bytes / 1000 ** power);
}

const ids = { byFile: new WeakMap<File, number>(), count: 0 };

// The text field's value, which React Aria needs only to tell none from some.
export function countOf(files: readonly File[]): string {
  return files.length === 0 ? '' : String(files.length);
}

// A row's key: two files can share a name.
export function idOf(file: File): number {
  const known = ids.byFile.get(file);
  if (known !== undefined) return known;
  ids.count += 1;
  ids.byFile.set(file, ids.count);
  return ids.count;
}

// Extensions match the name, since a browser gives a type it doesn't know,
// such as .ged, no MIME type.
export function isAccepted(
  file: Pick<File, 'name' | 'type'>,
  types: readonly string[] | undefined,
): boolean {
  if (types === undefined || types.length === 0) return true;
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  return types
    .map((type) => type.trim().toLowerCase())
    .some((type) => {
      if (type === '*/*') return true;
      if (type.startsWith('.')) return name.endsWith(type);
      if (type.endsWith('/*')) return mime.startsWith(type.slice(0, -1));
      return type === mime;
    });
}

// iOS grays out files whose extension it doesn't know, such as .ged, once
// another type is listed too. The generic type lets every file be picked, and
// isAccepted checks it afterwards. Measured on iOS 27.3.
export function pickerTypes(types: readonly string[]): readonly string[] {
  const isMixed =
    types.length > 1 && types.some((type) => type.trimStart().startsWith('.'));
  return isMixed ? [...types, 'application/octet-stream'] : types;
}

export async function readDrop(items: DropItems): Promise<Picked> {
  const files = await Promise.all(
    items.filter((item) => item.kind === 'file').map((item) => item.getFile()),
  );
  const folders = items
    .filter((item) => item.kind === 'directory')
    .map(({ name }) => name);
  return { files, folders };
}

// Every file is judged on its own, so one refusal doesn't cost the others.
export function sortFiles(
  { files, folders }: Picked,
  room: number,
  limits: Limits,
): { accepted: File[]; refused: RefusedFile[] } {
  const accepted: File[] = [];
  const refused: RefusedFile[] = folders.map((name) => ({
    name,
    reason: 'type',
  }));
  for (const file of files) {
    const { name } = file;
    if (!isAccepted(file, limits.acceptedFileTypes)) {
      refused.push({ name, reason: 'type' });
    } else if (file.size > limits.maxFileSize) {
      refused.push({ name, reason: 'size' });
    } else if (accepted.length >= room) {
      refused.push({ name, reason: 'count' });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, refused };
}
