import type { ReactNode } from 'react';

import {
  Autocomplete as AriaAutocomplete,
  type AutocompleteProps as AriaAutocompleteProps,
  Menu as AriaMenu,
  type MenuProps as AriaMenuProps,
  type MenuSectionProps as AriaMenuSectionProps,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
  type SeparatorProps as AriaSeparatorProps,
  SearchFieldContext,
  useFilter,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Input } from '#/components/ui/inputs/input';
import {
  InputGroup,
  InputGroupAddon,
} from '#/components/ui/inputs/input-group';
import { Dialog, type DialogProps } from '#/components/ui/overlays/dialog';
import {
  MenuGroup,
  MenuItem,
  type MenuItemProps,
  MenuLabel,
  type MenuLabelProps,
  MenuSeparator,
} from '#/components/ui/overlays/menu-item';
import { emptyState, itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';

// title names the dialog, which shows no heading.
export type CommandDialogProps = {
  'aria-label'?: never;
  'aria-labelledby'?: never;
  title?: string;
} & Omit<DialogProps, 'aria-label' | 'aria-labelledby'>;

// Command owns the input's value: use its inputValue, defaultInputValue and
// onInputChange.
export type CommandInputProps = {
  defaultValue?: never;
  placeholder?: string;
  value?: never;
} & Omit<AriaSearchFieldProps, 'children' | 'defaultValue' | 'value'>;

// Words that find the item without appearing in it.
export type CommandItemProps<T extends object = object> = {
  keywords?: readonly string[];
} & MenuItemProps<T>;

export type CommandListProps<T extends object = object> = {
  className?: string;
  // Shown when nothing matches what's typed.
  emptyLabel?: string;
} & Omit<AriaMenuProps<T>, 'className' | 'renderEmptyState' | 'style'>;

export type CommandProps = { children: ReactNode; className?: string } & Omit<
  AriaAutocompleteProps,
  'children'
>;

// Filters the list by what's typed in the input, ignoring case, accents and
// the spaces around it, since a phone's keyboard adds one after a word.
export function Command({ className, filter, ...props }: CommandProps) {
  const { contains } = useFilter({ sensitivity: 'base' });
  const isContained = (text: string, input: string) =>
    contains(text, input.trim());
  return (
    <div
      className={cn('flex size-full flex-col overflow-hidden', className)}
      data-slot="command"
    >
      <AriaAutocomplete filter={filter ?? isContained} {...props} />
    </div>
  );
}

const defaultStrings = {
  emptyLabel: 'No results',
  searchLabel: 'Search',
  title: 'Command palette',
};

declare global {
  interface OakossUiStrings {
    command: typeof defaultStrings;
  }
}

// An untyped spread's aria-label or aria-labelledby is dropped so it can't
// replace the title; a blank title falls back to the default.
export function CommandDialog({
  'aria-label': _ariaLabel,
  'aria-labelledby': _ariaLabelledby,
  children,
  className,
  showCloseButton = false,
  title = '',
  ...props
}: CommandDialogProps) {
  const strings = useStrings('command', defaultStrings);
  return (
    <Dialog
      className={cn('gap-0 p-0 sm:mt-16 sm:self-start', className)}
      data-slot="command-dialog"
      showCloseButton={showCloseButton}
      {...props}
      aria-label={title.trim() === '' ? strings.title : title}
    >
      <SearchFieldContext value={{ autoFocus: true }}>
        {children}
      </SearchFieldContext>
    </Dialog>
  );
}

// Sections divide themselves, as Select's and Combobox's do.
export function CommandGroup<T extends object>({
  className,
  ...props
}: AriaMenuSectionProps<T>) {
  return (
    <MenuGroup<T>
      {...props}
      className={cn(
        'not-first:-mx-1 not-first:mt-1 not-first:border-t not-first:border-border not-first:px-1 not-first:pt-1',
        className,
      )}
      kind="command"
    />
  );
}

export function CommandHeader(props: MenuLabelProps) {
  return <MenuLabel {...props} kind="command" />;
}

// The input keeps focus while the arrow keys move through the list, and
// Escape clears what's typed. CommandDialog focuses it on open; inline, it
// waits for the user. It's named Search unless it has a name of its own.
export function CommandInput({
  'aria-label': ariaLabel = '',
  className,
  placeholder,
  ...props
}: CommandInputProps) {
  const strings = useStrings('command', defaultStrings);
  const isNamed =
    ariaLabel.trim() !== '' || (props['aria-labelledby'] ?? '').trim() !== '';
  return (
    <AriaSearchField
      className={cx('border-b border-border p-2', className)}
      data-slot="command-input-wrapper"
      {...props}
      {...defined({
        'aria-label': isNamed ? ariaLabel || undefined : strings.searchLabel,
      })}
    >
      <InputGroup>
        <InputGroupAddon>
          <Icon.Search aria-hidden />
        </InputGroupAddon>
        <Input data-slot="command-input" {...defined({ placeholder })} />
      </InputGroup>
    </AriaSearchField>
  );
}

export function CommandItem<T extends object>({
  keywords,
  ...props
}: CommandItemProps<T>) {
  const label = itemTextValue(props.textValue, props.children);
  return (
    <MenuItem<T>
      {...props}
      kind="command"
      textValue={[label, ...(keywords ?? [])].filter(Boolean).join(' ')}
    />
  );
}

export function CommandList<T extends object>({
  className,
  emptyLabel,
  ...props
}: CommandListProps<T>) {
  const strings = useStrings('command', defaultStrings);
  return (
    <AriaMenu<T>
      className={cn(
        'max-h-72 scroll-py-1 overflow-y-auto overscroll-contain p-1 outline-none',
        className,
      )}
      data-slot="command-list"
      {...defined({
        renderEmptyState: emptyState(
          emptyLabel ?? strings.emptyLabel,
          'py-6 text-center',
        ),
      })}
      {...props}
    />
  );
}

export function CommandSeparator(props: AriaSeparatorProps) {
  return <MenuSeparator {...props} kind="command" />;
}
