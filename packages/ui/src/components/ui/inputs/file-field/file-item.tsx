import { type ComponentProps, useCallback, useState } from 'react';
import { useLocale } from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Button } from '#/components/ui/inputs/button';
import { cn, defined } from '#/lib/cx';

import { formatSize } from './file-field-core';

export const defaultStrings = {
  addedLabel: (count: number) =>
    count === 1
      ? '1 file added'
      : `${count.toLocaleString('en-US')} files added`,
  chooseLabel: 'Choose file',
  chooseMultipleLabel: 'Choose files',
  dropLabel: 'or drop it here',
  dropMultipleLabel: 'or drop them here',
  removedLabel: (name: string) => `${name} removed`,
  removeLabel: (name: string) => `Remove ${name}`,
  requiredHint: 'Required',
  tooLargeLabel: (name: string, limit: string) =>
    `${name} is larger than ${limit}.`,
  tooManyLabel: (count: number) =>
    count === 1
      ? 'You can choose only one file.'
      : `You can choose up to ${count.toLocaleString('en-US')} files.`,
  wrongTypeLabel: (name: string) => `${name} isn’t an accepted type of file.`,
};

declare global {
  interface OakossUiStrings {
    fileField: typeof defaultStrings;
  }
}

export type FileFieldMessages = typeof defaultStrings;

export type FileItemProps = {
  // The File itself, or what's known of one already uploaded, which has no
  // preview.
  file: { size: number } & Pick<File, 'name' | 'type'>;
  isDisabled?: boolean | undefined;
  // There's no remove button without it.
  onRemove?: (() => void) | undefined;
  removeLabel?: string | undefined;
} & ComponentProps<'li'>;

// Children go under the size, such as a Progress.
export function FileItem({
  children,
  className,
  file,
  isDisabled,
  onRemove,
  removeLabel,
  ...props
}: FileItemProps) {
  const { locale } = useLocale();
  const strings = useFileFieldStrings();
  return (
    <li
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-control border border-border p-2 text-sm',
        className,
      )}
      data-slot="file-item"
      {...props}
    >
      <Preview file={file} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium wrap-anywhere">{file.name}</span>
        <span className="text-muted-foreground">
          {formatSize(file.size, locale)}
        </span>
        {children}
      </div>
      {onRemove ? (
        <Button
          aria-label={removeLabel ?? strings.removeLabel(file.name)}
          data-slot="file-item-remove"
          intent="neutral"
          {...defined({ isDisabled })}
          onPress={({ target }) => {
            focusNearby(target);
            onRemove();
          }}
          size="icon-sm"
          variant="ghost"
        >
          <Icon.X />
        </Button>
      ) : null}
    </li>
  );
}

// Safari drops the role from a list whose markers are hidden.
export function FileList({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      className={cn('flex flex-col gap-2', className)}
      data-slot="file-list"
      role="list"
      {...props}
    />
  );
}

export function useFileFieldStrings(messages?: Partial<FileFieldMessages>) {
  return useStrings('fileField', defaultStrings, messages);
}

// Moves focus off a row that's about to go: to the next row's button, the one
// before it, or the field's own.
function focusNearby(button: Element) {
  const row = button.closest('[data-slot=file-item]');
  const near = row?.nextElementSibling ?? row?.previousElementSibling;
  const field = row?.closest('[data-slot=file-field]');
  const target =
    near?.querySelector('[data-slot=file-item-remove]') ??
    field?.querySelector('[data-slot=file-field-button]');
  if (target instanceof HTMLElement) target.focus();
}

function Photo({ file, onError }: { file: File; onError: () => void }) {
  const ref = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      image.src = url;
      return () => {
        URL.revokeObjectURL(url);
      };
    },
    [file],
  );
  return (
    <img
      alt=""
      className="size-full object-cover"
      decoding="async"
      onError={onError}
      ref={ref}
    />
  );
}

// A photo, or an icon for a file the browser can't draw, as HEIC in Chrome.
function Preview({ file }: { file: FileItemProps['file'] }) {
  const [isBroken, setIsBroken] = useState(false);
  const isPhoto = file instanceof File && file.type.startsWith('image/');
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted text-muted-foreground"
      data-slot="file-item-preview"
    >
      {isPhoto && !isBroken ? (
        <Photo
          file={file}
          onError={() => {
            setIsBroken(true);
          }}
        />
      ) : (
        <Icon.File className="size-5" />
      )}
    </span>
  );
}
