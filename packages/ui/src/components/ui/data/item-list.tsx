import {
  type ComponentProps,
  createContext,
  type RefObject,
  use,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';
import { useObjectRef } from 'react-aria';
import { CheckboxButton, CheckboxField } from 'react-aria-components';
import { tv } from 'tailwind-variants/lite';

import { useStrings } from '#/components/strings-provider';
import {
  Item,
  type ItemProps,
  ItemTitleIdContext,
} from '#/components/ui/data/item';
import { CheckboxIndicator } from '#/components/ui/inputs/checkbox';
import { announce } from '#/lib/announce';
import { cn, defined } from '#/lib/cx';

export type ItemListItemProps = { id: string } & Omit<ItemProps, 'id' | 'role'>;

export type ItemListMessages = {
  countLabel: (count: number, max: number) => string;
  // Follows the count once the limit is reached.
  limitLabel: (max: number) => string;
};

export type ItemListProps = {
  layout?: 'grid' | 'list' | undefined;
  messages?: Partial<ItemListMessages> | undefined;
} & ItemListName &
  ItemListSelection &
  Omit<
    ComponentProps<'div'>,
    'aria-label' | 'aria-labelledby' | 'onSelect' | 'role'
  >;

type ItemListName =
  | { 'aria-label': string; 'aria-labelledby'?: string | undefined }
  | { 'aria-label'?: string | undefined; 'aria-labelledby': string };

// The app holds the selection, so it can drop a row it deletes: a chosen row
// that's gone would still count toward the limit.
type ItemListSelection =
  | {
      // How many rows can be selected at once.
      maxSelected?: number | undefined;
      onSelectionChange: (keys: Set<string>) => void;
      selectedKeys: ReadonlySet<string> | readonly string[];
      // `multiple` gives each row a checkbox and turns its link off.
      selectionMode: 'multiple' | 'none';
    }
  | {
      maxSelected?: undefined;
      onSelectionChange?: undefined;
      selectedKeys?: undefined;
      selectionMode?: 'none' | undefined;
    };

type Selection = {
  isFull: boolean;
  keys: ReadonlySet<string>;
  statusId: string | undefined;
  toggle: (key: string, isSelected: boolean) => void;
};

type SelectionOptions = Pick<
  ItemListProps,
  | 'maxSelected'
  | 'messages'
  | 'onSelectionChange'
  | 'selectedKeys'
  | 'selectionMode'
>;

const defaultMessages: ItemListMessages = {
  countLabel: (count, max) => `${String(count)} of ${String(max)} selected.`,
  limitLabel: () => 'Clear one to choose another.',
};

declare global {
  interface OakossUiStrings {
    itemList: ItemListMessages;
  }
}

const SelectionContext = createContext<null | Selection>(null);

const listStyles = tv({
  variants: {
    // A card's image goes across its top, over the checkbox and the text.
    layout: {
      grid: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4 [&>[data-slot=item]]:content-start [&>[data-slot=item]]:items-start [&>[data-slot=item]>[data-variant=image]]:order-first [&>[data-slot=item]>[data-variant=image]]:aspect-video [&>[data-slot=item]>[data-variant=image]]:h-auto [&>[data-slot=item]>[data-variant=image]]:w-full [&>[data-slot=item]>[data-variant=image]]:translate-y-0',
      list: 'flex flex-col gap-2.5',
    },
  },
});

const selectableStyles = cn(
  'data-selected:border-primary data-selected:bg-primary/10 dark:data-selected:bg-primary/20 forced-colors:data-selected:border-[Highlight]',
  'has-[[data-slot=item-list-checkbox][data-hovered]]:not-data-selected:bg-muted',
  'has-[[data-slot=item-list-checkbox][data-focus-visible]]:outline-(length:--ring-width) has-[[data-slot=item-list-checkbox][data-focus-visible]]:outline-offset-2 has-[[data-slot=item-list-checkbox][data-focus-visible]]:outline-ring has-[[data-slot=item-list-checkbox][data-focus-visible]]:outline-solid',
);

// Items that open, or are selected while the app asks for a choice. It stays
// the same list in both modes.
export function ItemList({
  'aria-label': label,
  'aria-labelledby': labelledBy,
  children,
  className,
  layout = 'list',
  maxSelected,
  messages,
  onSelectionChange,
  selectedKeys,
  selectionMode = 'none',
  ...props
}: ItemListProps) {
  const { selection, status } = useSelection({
    maxSelected,
    messages,
    onSelectionChange,
    selectedKeys,
    selectionMode,
  });
  return (
    <div
      data-slot="item-list"
      {...props}
      className={cn('flex w-full flex-col gap-3', className)}
      data-layout={layout}
    >
      {status === '' ? null : (
        <p
          className="text-sm text-muted-foreground"
          data-slot="item-list-status"
          id={selection?.statusId}
        >
          {status}
        </p>
      )}
      <div
        aria-label={label}
        aria-labelledby={labelledBy}
        className={cn(listStyles({ layout }))}
        data-slot="item-list-items"
        role="list"
      >
        <SelectionContext value={selection}>{children}</SelectionContext>
      </div>
    </div>
  );
}

// An Item with an `id`. Its title names its checkbox, so it needs an
// ItemTitle.
export function ItemListItem({
  children,
  className,
  href,
  id,
  onBlur,
  onFocus,
  ref,
  ...props
}: ItemListItemProps) {
  const selection = use(SelectionContext);
  const rowRef = useObjectRef(ref);
  const focusWithinRef = useFocusAfterRemoval(rowRef);
  const isSelected = selection?.keys.has(id) ?? false;
  return (
    <Item
      {...props}
      className={cn(selection && selectableStyles, className)}
      data-key={id}
      data-selected={isSelected ? 'true' : undefined}
      {...defined({ href: selection ? undefined : href })}
      onBlur={(event) => {
        focusWithinRef.current = false;
        onBlur?.(event);
      }}
      onFocus={(event) => {
        focusWithinRef.current = true;
        onFocus?.(event);
      }}
      ref={rowRef}
      role="listitem"
    >
      {selection ? <RowCheckbox id={id} selection={selection} /> : null}
      <SelectionContext value={null}>{children}</SelectionContext>
    </Item>
  );
}

// Its label stretches over the row, so the whole row toggles it.
function RowCheckbox({ id, selection }: { id: string; selection: Selection }) {
  return (
    <CheckboxField
      {...defined({
        'aria-describedby': selection.statusId,
        'aria-labelledby': use(ItemTitleIdContext),
      })}
      isSelected={selection.keys.has(id)}
      onChange={(next) => {
        selection.toggle(id, next);
      }}
    >
      <CheckboxButton
        className="flex min-h-6 items-center after:absolute after:inset-0 after:rounded-control"
        data-slot="item-list-checkbox"
      >
        {(state) => (
          <CheckboxIndicator isCard state={state} targetSize={false} />
        )}
      </CheckboxButton>
    </CheckboxField>
  );
}

// A choice past the limit is turned down and the limit announced; it never
// replaces an earlier one.
function useSelection({
  maxSelected = Infinity,
  messages,
  onSelectionChange,
  selectedKeys,
  selectionMode,
}: SelectionOptions): { selection: null | Selection; status: string } {
  const text = useStrings('itemList', defaultMessages, messages);
  const id = useId();
  if (selectionMode !== 'multiple') return { selection: null, status: '' };
  const keys = new Set(selectedKeys);
  const isFull = keys.size >= maxSelected;
  const statusOf = (count: number) => {
    if (maxSelected === Infinity) return '';
    const counted = text.countLabel(count, maxSelected);
    return count < maxSelected
      ? counted
      : `${counted} ${text.limitLabel(maxSelected)}`;
  };
  const toggle = (key: string, isSelected: boolean) => {
    if (isSelected && isFull) {
      announce(statusOf(keys.size));
      return;
    }
    const next = new Set(keys);
    if (isSelected) next.add(key);
    else next.delete(key);
    announce(statusOf(next.size));
    onSelectionChange?.(next);
  };
  const status = statusOf(keys.size);
  const statusId = status === '' ? undefined : id;
  return { selection: { isFull, keys, statusId, toggle }, status };
}

const focusable = ':is(input, button):not([disabled]), a[href]';

// Longer than a dialog keeps the page inert after its row is removed.
const maxFrames = 30;

function focusList(list: HTMLElement) {
  list.tabIndex = -1;
  list.focus();
  list.addEventListener(
    'blur',
    () => {
      list.removeAttribute('tabindex');
    },
    { once: true },
  );
}

// Focuses the next row left, else the one before it, else the list.
function focusNearest(row: HTMLElement, focusWithinRef: RefObject<boolean>) {
  const list = row.parentElement;
  if (!list || !focusWithinRef.current) return;
  const rows = [...list.children];
  const index = rows.indexOf(row);
  const nearest = [
    ...rows.slice(index + 1),
    ...rows.slice(0, index).toReversed(),
  ];
  const move = (frames: number) => {
    if (row.isConnected || document.activeElement !== document.body) return;
    if (list.closest('[inert]') && frames > 0) {
      requestAnimationFrame(() => {
        move(frames - 1);
      });
      return;
    }
    const target = nearest
      .filter((each) => each.isConnected)
      .map((each) => each.querySelector<HTMLElement>(focusable))
      .find((each) => each !== null);
    if (target) target.focus();
    else focusList(list);
  };
  queueMicrotask(() => {
    move(maxFrames);
  });
}

// A removed row takes the focus in it along. React's focus events reach the
// row from its menus and dialogs too, so theirs counts as in it.
function useFocusAfterRemoval(rowRef: RefObject<HTMLElement | null>) {
  const focusWithinRef = useRef(false);
  useLayoutEffect(() => {
    const row = rowRef.current;
    return () => {
      if (row) focusNearest(row, focusWithinRef);
    };
  }, [rowRef]);
  return focusWithinRef;
}
