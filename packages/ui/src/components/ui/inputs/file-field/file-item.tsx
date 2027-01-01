import { type ComponentProps, useCallback, useState } from 'react';
import { useLocale } from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  type ItemProps,
  ItemTitle,
} from '#/components/ui/data/item';
import { Button } from '#/components/ui/inputs/button';
import { defined } from '#/lib/cx';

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
  // Disables the remove button; a row with an `href` still opens its file.
  isDisabled?: boolean | undefined;
  // There's no remove button without it.
  onRemove?: (() => void) | undefined;
  removeLabel?: string | undefined;
} & ItemProps;

// Children go under the size, such as a Progress, and above a linked row's
// link, so a control among them works.
export function FileItem({
  children,
  file,
  isDisabled,
  onRemove,
  removeLabel,
  size = 'sm',
  variant = 'outline',
  ...props
}: FileItemProps) {
  const { locale } = useLocale();
  const strings = useFileFieldStrings();
  return (
    <Item data-slot="file-item" {...props} size={size} variant={variant}>
      <Preview file={file} />
      <ItemContent>
        <ItemTitle className="line-clamp-none wrap-anywhere">
          {file.name}
        </ItemTitle>
        <ItemDescription>{formatSize(file.size, locale)}</ItemDescription>
        <div className="relative z-10 flex flex-col gap-1 empty:hidden">
          {children}
        </div>
      </ItemContent>
      {onRemove ? (
        <ItemActions>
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
        </ItemActions>
      ) : null}
    </Item>
  );
}

export function FileList(props: ComponentProps<'div'>) {
  return <ItemGroup data-slot="file-list" {...props} />;
}

export function useFileFieldStrings(messages?: Partial<FileFieldMessages>) {
  return useStrings('fileField', defaultStrings, messages);
}

// Moves focus off a row that's about to go: to the next remove button that can
// take it, the one before, or the field's own button. A list inside a row has
// its own.
function focusNearby(button: Element) {
  const list = button.closest('[role=list]');
  const buttons = [
    ...(list?.querySelectorAll('[data-slot=file-item-remove]:enabled') ?? []),
  ].filter((each) => each.closest('[role=list]') === list);
  const index = buttons.indexOf(button);
  const target =
    buttons[index + 1] ??
    buttons[index - 1] ??
    button
      .closest('[data-slot=file-field]')
      ?.querySelector('[data-slot=file-field-button]');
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
  return <img alt="" decoding="async" onError={onError} ref={ref} />;
}

// A photo, or an icon for a file the browser can't draw, as HEIC in Chrome.
function Preview({ file }: { file: FileItemProps['file'] }) {
  const [isBroken, setIsBroken] = useState(false);
  const isPhoto = file instanceof File && file.type.startsWith('image/');
  return (
    <ItemMedia
      className="bg-muted text-muted-foreground group-data-[size=sm]/item:size-10"
      variant="image"
    >
      {isPhoto && !isBroken ? (
        <Photo
          file={file}
          onError={() => {
            setIsBroken(true);
          }}
        />
      ) : (
        <Icon.File className="size-1/2" />
      )}
    </ItemMedia>
  );
}
