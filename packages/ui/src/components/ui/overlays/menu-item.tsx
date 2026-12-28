import type { ReactNode } from 'react';

import {
  Header as AriaHeader,
  type HeaderProps as AriaHeaderProps,
  Keyboard as AriaKeyboard,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  MenuSection as AriaMenuSection,
  type MenuSectionProps as AriaMenuSectionProps,
  Separator as AriaSeparator,
  type SeparatorProps as AriaSeparatorProps,
  Text as AriaText,
  KeyboardContext,
} from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import * as Icon from '#/components/icons';
import { itemTextValue } from '#/lib/collection';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

// An item's props without its label. Omit flattens MenuItemLabel's union, so
// a wrapper omits from this and adds MenuItemLabel back.
export type MenuItemBaseProps<T extends object = object> = {
  description?: ReactNode;
  // Lines the label up with items that show an icon or selection mark.
  inset?: boolean;
  intent?: 'destructive' | 'neutral';
  // An avatar or icon before the text, hidden from screen readers.
  media?: ReactNode;
  shortcut?: ReactNode;
} & Omit<AriaMenuItemProps<T>, 'children' | 'textValue'>;

// Typeahead matches an item's text, so a label that isn't plain text needs
// textValue.
export type MenuItemLabel =
  | {
      children: number | readonly (number | string)[] | string;
      textValue?: string;
    }
  | { children?: ReactNode; textValue: string };

// The label is the children; the shortcut and description describe the item.
export type MenuItemProps<T extends object = object> = MenuItemBaseProps<T> &
  MenuItemLabel;

// Each part takes the component it belongs to, which names its data-slot.
export type MenuKind = 'command' | 'context-menu' | 'dropdown-menu';

export type MenuLabelProps = { inset?: boolean } & AriaHeaderProps;

export type MenuSubTriggerProps<T extends object = object> = MenuItemLabel &
  Omit<MenuItemBaseProps<T>, 'shortcut'>;

const itemStyles = tv({
  // A submenu's trigger stays highlighted while focus is in the submenu, and
  // items in a selecting menu leave room at the start for the mark.
  base: [
    // Forced colors' backplate would cover the focused option's text. A
    // description stays muted until its own option has focus, not the list.
    'relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none focus:bg-accent focus:text-accent-foreground disabled:opacity-50 forced-colors:focus:bg-[Highlight] forced-colors:focus:text-[HighlightText] forced-colors:focus:forced-color-adjust-none forced-colors:disabled:text-[GrayText] forced-colors:disabled:opacity-100 [&_[slot=description]]:text-xs [&_[slot=description]]:text-muted-foreground focus:[&_[slot=description]]:text-inherit',
    'open:bg-accent open:text-accent-foreground data-selection-mode:ps-8 focus:[&_kbd]:text-inherit [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  ],
  variants: {
    inset: { false: '', true: 'ps-8' },
    intent: {
      destructive:
        'text-(--menu-text) [--menu-subtle:var(--color-destructive-subtle)] [--menu-text:var(--color-destructive-text)] open:bg-(--menu-subtle) open:text-(--menu-text) focus:bg-(--menu-subtle) focus:text-(--menu-text)',
      neutral: '',
    },
  },
});

export function MenuGroup<T extends object>({
  kind,
  ...props
}: { kind: MenuKind } & AriaMenuSectionProps<T>) {
  return <AriaMenuSection<T> data-slot={`${kind}-group`} {...props} />;
}

// A string label becomes the item's typeahead text. `end` sits after the
// label, where a submenu's chevron goes.
export function MenuItem<T extends object>({
  children,
  className,
  description,
  end,
  inset = false,
  intent = 'neutral',
  kind,
  media,
  shortcut,
  textValue,
  ...props
}: { end?: ReactNode; kind: MenuKind } & MenuItemProps<T>) {
  return (
    <AriaMenuItem<T>
      className={cx(itemStyles({ inset, intent }), className)}
      data-intent={intent}
      data-slot={`${kind}-item`}
      {...defined({ textValue: itemTextValue(textValue, children) })}
      {...props}
    >
      {({ isSelected, selectionMode }) => (
        <>
          {selectionMode === 'none' ? null : (
            <span
              aria-hidden
              className="pointer-events-none absolute start-2 flex size-4 items-center justify-center"
              data-slot={`${kind}-${selectionMode === 'single' ? 'radio' : 'checkbox'}-item-indicator`}
            >
              {isSelected ? <SelectionMark mode={selectionMode} /> : null}
            </span>
          )}
          <ItemContent description={description} kind={kind} media={media}>
            {children}
          </ItemContent>
          {shortcut === undefined || shortcut === null ? null : (
            <MenuShortcut kind={kind}>{shortcut}</MenuShortcut>
          )}
          {end}
        </>
      )}
    </AriaMenuItem>
  );
}

export function MenuLabel({
  className,
  inset = false,
  kind,
  ...props
}: { kind: MenuKind } & MenuLabelProps) {
  return (
    <AriaHeader
      className={cn(
        'px-2 py-1.5 text-xs font-medium text-muted-foreground',
        inset && 'ps-8',
        className,
      )}
      data-inset={inset || undefined}
      data-slot={`${kind}-label`}
      {...props}
    />
  );
}

export function MenuSeparator({
  className,
  kind,
  ...props
}: { kind: MenuKind } & AriaSeparatorProps) {
  return (
    <AriaSeparator
      className={cn('-mx-1 my-1 border-t border-border', className)}
      data-slot={`${kind}-separator`}
      {...props}
    />
  );
}

export function MenuSubTrigger<T extends object>({
  kind,
  ...props
}: { kind: MenuKind } & MenuSubTriggerProps<T>) {
  return (
    <MenuItem<T>
      {...props}
      data-slot={`${kind}-sub-trigger`}
      end={chevron}
      kind={kind}
    />
  );
}

const chevron = (
  <Icon.ChevronRight aria-hidden className="ms-auto size-4 rtl:rotate-180" />
);

function ItemContent({
  children,
  description,
  kind,
  media,
}: {
  children: ReactNode;
  description: ReactNode;
  kind: MenuKind;
  media: ReactNode;
}) {
  return (
    <>
      {isEmptyNode(media) ? null : (
        <span
          aria-hidden
          className="flex shrink-0"
          data-slot={`${kind}-item-media`}
        >
          {media}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
        <AriaText className="flex items-center gap-2" slot="label">
          {children}
        </AriaText>
        {description === undefined || description === null ? null : (
          <AriaText slot="description">{description}</AriaText>
        )}
      </span>
    </>
  );
}

// React Aria gives the item's shortcut an id through KeyboardContext; keys
// inside it get none, so ids stay unique.
function MenuShortcut({
  children,
  kind,
}: {
  children: ReactNode;
  kind: MenuKind;
}) {
  return (
    <AriaKeyboard
      className="ms-auto ps-4 font-sans text-xs tracking-widest text-muted-foreground"
      data-slot={`${kind}-shortcut`}
    >
      <KeyboardContext value={{}}>{children}</KeyboardContext>
    </AriaKeyboard>
  );
}

function SelectionMark({ mode }: { mode: 'multiple' | 'single' }) {
  return mode === 'single' ? (
    <Icon.Circle className="size-2 fill-current" />
  ) : (
    <Icon.Check className="size-4" />
  );
}
